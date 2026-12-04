import { conversationListFixture, expect, label, STAMP, test, visit } from './fixtures.mjs';

const list = '/api/conversations';
const entry = { id: 'library-header-record', title: '市立图书馆馆藏版本讨论与参考索引及历年编目变更复核记录', pinned: true, updatedAt: STAMP };
const detail = list + '/' + entry.id;
const plan = detail + '/plan-tasks';
const pending = '/api/hitl/pending';
const reads = [list, detail, pending, plan];
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', ...reads]);
const historyLabel = label('chat.conversations', '会话');
const drawerLabel = label('chat.conversations', '会话列表');
const refreshLabel = label('chat.refreshConversation', '刷新对话');
const refreshHint = label('chat.refreshConversationHint', '重新读取会话列表、消息、待审批项和执行计划');
const pinnedLabel = label('chat.pinned', '已置顶');
const pendingLabel = label('chat.pendingApprovals', '待审批 {{count}}').replace('{{count}}', '2');
const modes = [
    ['single', 'chat.agentModePiSingle', 1440, 'light'],
    ['deep', 'chat.agentModeDeep', 390, 'dark'],
    ['plan_execute', 'chat.agentModePlanExecuteLabel', 390, 'light'],
    ['supervisor', 'chat.agentModeSupervisorLabel', 1440, 'dark']
];
const button = (region, name) => region.getByRole('button', { name, exact: true });
const appearance = (locator, outerBadge = false) => locator.evaluate((el, fromBadge) => {
    if (fromBadge) el = el.closest('.semi-tag, .chat-header-badge');
    const bounds = el.getBoundingClientRect(), css = getComputedStyle(el);
    return {
        height: Math.round(bounds.height * 100) / 100, width: Math.round(bounds.width * 100) / 100,
        font: [css.fontSize, css.lineHeight, css.fontWeight],
        color: css.color, background: css.backgroundColor, radius: css.borderRadius
    };
}, outerBadge);

for (const [mode, modeKey, width, colorScheme] of modes) {
    const touch = width === 390;
    test.describe(`conversation header ${mode}`, { tag: touch ? ['@mobile'] : [] }, () => {
        test.use({ appPermissions: ['auth:self', 'chat:read', 'hitl:read'], viewport: { width, height: 900 },
            colorScheme, hasTouch: touch, reducedMotion: 'reduce' });
        test('preserves the title, display labels, and four reads per refresh', async ({ page, mockApi }) => {
            await page.addInitScript(selectedMode => {
                const read = Storage.prototype.getItem;
                Storage.prototype.getItem = function (key) {
                    return key === 'csai-chat-agent-mode' ? JSON.stringify(selectedMode) : read.call(this, key);
                };
            }, mode);
            await page.route('**/api/**', route => {
                const request = route.request(), path = new URL(request.url()).pathname;
                if (request.method() === 'GET' && allowed.has(path)) return route.fallback();
                mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
                return route.abort('blockedbyclient');
            });
            mockApi.respond('GET', '/api/projects', { json: { projects: [] } });
            mockApi.respond('GET', list, (_, url) => ({ json: conversationListFixture([entry], url) }));
            mockApi.respond('GET', plan, { json: { tasks: [] } });
            mockApi.respond('GET', pending, { json: { items: [
                { id: 'library-review-one', conversationId: entry.id, reason: '馆藏分类复核' },
                { id: 'library-review-two', conversationId: entry.id, reason: '旧书目复核' },
                { id: 'foreign-review', conversationId: 'another-library', reason: '其他馆藏' }
            ] } });
            const record = { ...entry, messages: [{ id: 'book-note', role: 'user', content: '这是固定的模拟目录说明。' }] };
            mockApi.respond('GET', detail, { json: record });
            const main = await visit(page, 'chat?conversation=' + entry.id);
            const header = main.locator('.chat-header');
            const heading = header.getByRole('heading', { name: entry.title, exact: true });
            const description = header.getByText(label('chat.conversationHint', '会话历史与工具执行过程会自动落库'), { exact: true });
            const modeLabel = header.getByText(label(modeKey), { exact: true });
            const pinned = header.getByText(pinnedLabel, { exact: true });
            const waiting = header.getByText(pendingLabel, { exact: true });
            const refresh = button(header, refreshLabel);
            const menu = header.getByRole('button', { name: new RegExp(`^(?:menu )?${historyLabel}$`) });
            await expect(heading).toHaveAttribute('title', entry.title);
            await expect(description).toBeVisible();
            await expect(modeLabel).toBeVisible();
            await expect(pinned).toBeVisible();
            await expect(waiting).toBeVisible();
            await expect(refresh).toHaveAttribute('title', refreshHint);
            await expect(main.getByText('这是固定的模拟目录说明。', { exact: true })).toBeVisible();
            await expect.poll(() => reads.every(path => mockApi.calls('GET', path).some(call => call.fulfilled))).toBe(true);
            await page.evaluate(() => document.fonts.ready);
            const metrics = {
                heading: await appearance(heading), description: await appearance(description), mode: await appearance(modeLabel, true),
                pinned: await appearance(pinned, true), waiting: await appearance(waiting, true), refresh: await appearance(refresh),
                menu: touch ? await appearance(menu) : null
            };
            console.log('conversation header metrics', mode, JSON.stringify(metrics));
            expect(metrics.heading.font).toEqual(touch ? ['20px', '28px', '600'] : ['18px', '25.2px', '600']);
            expect(metrics.heading.height).toBe(touch ? 56 : 25.19);
            expect(metrics.description.font).toEqual(['12px', '18px', '400']);
            expect([metrics.refresh.width, metrics.refresh.height]).toEqual(touch ? [96, 32] : [104, 32]);
            for (const badge of [metrics.mode, metrics.pinned, metrics.waiting]) {
                expect(badge.height).toBe(20);
                expect(badge.font).toEqual(['12px', '16px', '400']);
                expect(badge.radius).toBe('6px');
            }
            let menuSemantics;
            if (touch) {
                expect([metrics.menu.width, metrics.menu.height]).toEqual([68, 32]);
                const closed = await menu.getAttribute('aria-expanded');
                const exactName = await button(header, historyLabel).count();
                await menu.tap();
                const panel = page.getByRole('dialog', { name: drawerLabel, exact: true });
                await expect(panel).toBeVisible();
                const open = await menu.getAttribute('aria-expanded');
                await button(panel, label('common.close', '关闭')).tap();
                await expect(panel).toBeHidden();
                menuSemantics = [closed, open, await menu.getAttribute('aria-expanded'), exactName];
            } else {
                await expect(menu).toHaveCount(0);
            }

            let release;
            const gate = new Promise(resolve => { release = resolve; });
            mockApi.respond('GET', detail, async () => { await gate; return { json: record }; });
            const counts = () => reads.map(path => mockApi.calls('GET', path).length);
            const before = counts();
            const additions = () => counts().map((value, i) => value - before[i]);
            try {
                if (touch) await refresh.tap(); else await refresh.press('Enter');
                await expect.poll(additions).toEqual([1, 1, 1, 1]);
                await expect(refresh).toBeEnabled();
                if (!touch) await expect(refresh).toBeFocused();
                if (touch) await refresh.tap(); else await refresh.press('Space');
                await expect.poll(additions).toEqual([2, 2, 2, 2]);
                const requests = reads.map((path, i) => mockApi.calls('GET', path).slice(before[i]).map(call => call.query));
                expect(requests).toEqual([
                    Array(2).fill('?limit=20&offset=0&project_id=__none__&group_by_project=1'),
                    Array(2).fill('?include_process_details=1'),
                    Array(2).fill(`?conversationId=${entry.id}&pageSize=50`),
                    ['', '']
                ]);
            } finally { release(); }
            await expect(main.getByText('这是固定的模拟目录说明。', { exact: true })).toBeVisible();
            await expect(page).toHaveURL(url => url.hash === '#/chat?conversation=' + entry.id);
            expect(mockApi.writes()).toEqual([]);
            if (touch) expect(menuSemantics).toEqual(['false', 'true', 'false', 1]);
        });
    });
}
