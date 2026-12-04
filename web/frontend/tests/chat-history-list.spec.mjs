import { openHistoryDrawer, historyDrawer } from './chat-history-helpers.mjs';
import { conversationListFixture, expect, label, STAMP, test, visit } from './fixtures.mjs';

const book = { id: 'library-history-project', name: '市立图书馆馆藏' };
const archive = { id: 'library-held-thread', title: '原书目版本讨论', updatedAt: STAMP };
const defaultOther = { ...archive, id: 'library-older-thread', title: '借阅条目归档' };
const items = [
    { ...archive, id: 'library-project-first', projectId: book.id, title: '馆藏版本校对' },
    { ...archive, id: 'library-project-second', projectId: book.id, title: '索引记录整理' }
];
const listPath = '/api/conversations';
const detail = listPath + '/' + archive.id;
const plan = detail + '/plan-tasks';
const accepted = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', listPath, detail, plan]);
const empty = label('chat.noHistoryConversations', '暂无历史对话');
const noData = label('common.noData', '暂无数据');
const loading = label('common.loading', '加载中…');
const sidebarTitle = label('chat.historyTitle', '历史会话');
const recentLabel = label('chat.recentConversations', '最近对话');
const button = (area, name) => area.getByRole('button', { name, exact: true });
const listResponse = url => ({ json: conversationListFixture([archive, defaultOther, ...items], url) });
test.use({ appPermissions: ['auth:self', 'chat:read'] });

async function fixtures(page, mockApi) {
    await page.route('**/api/**', route => {
        const request = route.request(), path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && accepted.has(path)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/projects', { json: { projects: [book] } });
    mockApi.respond('GET', listPath, (_, url) => listResponse(url));
    mockApi.respond('GET', plan, { json: { tasks: [], total: 0, completed: 0, running: false } });
    const content = Array.from({ length: 36 }, (_, i) => '馆藏目录·第' + String(i + 1).padStart(2, '0') + '页').join('\n\n');
    mockApi.respond('GET', detail, { json: { ...archive, messages: [{ id: 'library-note', role: 'user', content }] } });
}

test('an expanded workspace is visually distinct from the current conversation', async ({ page, mockApi }, info) => {
    await fixtures(page, mockApi);
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await visit(page, 'chat?conversation=' + archive.id);
    await openHistoryDrawer(page);
    const drawer = historyDrawer(page);
    const folder = drawer.getByRole('button', { name: label('chat.defaultWorkspace', '默认工作区') + ' 2', exact: true });
    const current = drawer.getByTitle(archive.title, { exact: true });
    await expect(current).toHaveAttribute('aria-current', 'true');
    await expect(folder).toHaveAttribute('aria-expanded', 'true');
    await page.mouse.move(400, 400);
    await expect(folder).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const [folderBounds, rowBounds] = await Promise.all([folder.boundingBox(), current.locator('xpath=..').boundingBox()]);
    expect(rowBounds.y - folderBounds.y - folderBounds.height).toBeGreaterThanOrEqual(4);
    await page.screenshot({ path: info.outputPath('workspace-and-current.png'), animations: 'disabled' });
    await folder.press('Enter');
    await expect(folder).toHaveAttribute('aria-expanded', 'false');
    await expect(current).toBeHidden();
    await folder.press('Enter');
    await expect(folder).toHaveAttribute('aria-expanded', 'true');
    await expect(current).toHaveAttribute('aria-current', 'true');
    expect(mockApi.writes()).toEqual([]);
});

for (const [width, colorScheme, hasTouch] of [[1440, 'light', false], [390, 'dark', true]]) {
    test.describe(`history list at ${width}px`, () => {
        test.use({ viewport: { width, height: 900 }, colorScheme, hasTouch, reducedMotion: 'reduce' });

        test('keeps the current transcript and presents one loading status followed by named list items', async ({ page, mockApi }) => {
            await fixtures(page, mockApi);
            let release;
            const waiting = new Promise(resolve => { release = resolve; });
            mockApi.respond('GET', listPath, async (_, url) => {
                if (url.searchParams.get('project_id') === book.id) await waiting;
                return listResponse(url);
            });
            const main = await visit(page, 'chat?conversation=' + archive.id);
            const reading = main.locator('.chat-messages');
            await expect(reading.getByText('馆藏目录·第36页', { exact: true })).toBeVisible();
            const offset = await reading.evaluate(el => { el.scrollTop = 124; return el.scrollTop; });
            expect(offset).toBe(124);
            await openHistoryDrawer(page);
            const sidebar = page.locator('.chat-sidebar-inner:visible');
            const group = button(sidebar, book.name + ' 2');
            await expect(sidebar.getByText(archive.title, { exact: true })).toBeVisible();
            const region = sidebar.locator('[id=' + JSON.stringify(await group.getAttribute('aria-controls')) + ']');
            const before = mockApi.calls('GET', listPath).length;
            let obs;
            try {
                if (hasTouch) await group.tap();
                else await group.press('Enter');
                await expect(group).toHaveAttribute('aria-expanded', 'true');
                const lines = region.locator('[data-slot="skeleton"], .semi-skeleton-paragraph > li');
                await expect(lines).toHaveCount(6);
                await expect(lines.last()).toBeVisible();
                const sizes = await lines.evaluateAll(elements => elements.map(el => {
                    const { width, height, x, y } = el.getBoundingClientRect();
                    const { backgroundColor, animationName } = getComputedStyle(el);
                    return { width, height, x, y, backgroundColor, animationName };
                }));
                obs = {
                    sizes,
                    loading: await region.getByRole('status', { name: loading, exact: true }).count(),
                    listItems: await region.getByRole('listitem').count(),
                    falseEmpty: await region.getByText(noData, { exact: true }).count()
                };
                console.log('chat history placeholder', width, JSON.stringify(obs));
                await expect(region.getByText(items[0].title, { exact: true })).toHaveCount(0);
            } finally { release(); }
            await expect(region.getByText(items[1].title, { exact: true })).toBeVisible();
            const list = region.getByRole('list', { name: book.name, exact: true });
            const names = await list.getByRole('listitem').getByRole('button', { name: /馆藏版本校对|索引记录整理/ }).allTextContents();
            const rows = await region.locator('.chat-conv-item').evaluateAll(elements => elements.map(el => {
                const { width, height, x, y } = el.getBoundingClientRect();
                return { width, height, x, y };
            }));
            console.log('chat history rows', width, JSON.stringify(rows));
            await expect(region.getByRole('status', { name: loading, exact: true })).toHaveCount(0);
            await expect(page).toHaveURL(url => url.hash === '#/chat?conversation=' + archive.id);
            expect(await reading.evaluate(el => el.scrollTop)).toBe(offset);
            expect(mockApi.calls('GET', listPath).slice(before).map(call => call.query))
                .toEqual([`?limit=20&offset=0&project_id=${book.id}&group_by_project=1`]);
            expect(mockApi.writes()).toEqual([]);
            expect(obs).toMatchObject({ loading: 1, listItems: 0, falseEmpty: 0 });
            expect(obs.sizes.every(line => line.height === 16 && line.animationName === 'none')).toBe(true);
            expect(obs.sizes[5].width / obs.sizes[0].width).toBeCloseTo(0.6, 3);
            expect(obs.sizes[5].y - obs.sizes[0].y).toBe(130);
            expect(names.map((name, i) => name.startsWith(items[i].title))).toEqual([true, true]);
        });

        test('announces empty history only after a successful retry and keeps sidebar text readable', async ({ page, mockApi }) => {
            await fixtures(page, mockApi);
            const failure = '模拟馆藏清单暂未返回';
            mockApi.respond('GET', listPath, { status: 503, json: { error: failure } });
            const main = await visit(page, 'chat');
            await openHistoryDrawer(page);
            const sidebar = page.locator('.chat-sidebar-inner:visible');
            const status = sidebar.getByRole('status').filter({ hasText: empty });
            const emptyTitle = sidebar.getByText(empty, { exact: true });
            const summary = sidebar.getByText(noData, { exact: true });
            const heading = historyDrawer(page).getByText(sidebarTitle, { exact: true });
            const recent = sidebar.getByText(recentLabel + ' · 0', { exact: true });
            const appearance = control => control.evaluate(el => {
                const css = getComputedStyle(el);
                return [css.fontSize, css.lineHeight, css.fontWeight, css.color];
            });
            await expect(sidebar.getByText(failure, { exact: true })).toBeVisible();
            await expect(emptyTitle).toHaveCount(0);
            await expect(summary).toHaveCount(0);
            await expect(status).toHaveCount(0);
            const failedReads = mockApi.calls('GET', listPath).length;
            mockApi.respond('GET', listPath, { json: { conversations: [], projectGroups: [], total: 0 } });
            const retry = button(sidebar, label('common.refresh', '刷新'));
            if (hasTouch) await retry.tap(); else await retry.click();
            await expect(emptyTitle).toBeVisible();
            await expect(summary).toBeVisible();
            await expect(sidebar.getByText(failure, { exact: true })).toHaveCount(0);
            const spacing = await emptyTitle.evaluate(el => {
                const box = el.closest('.chat-sidebar-empty').getBoundingClientRect();
                return [el.getBoundingClientRect().top - box.top, box.height];
            });
            const metrics = {
                heading: await appearance(heading), recent: await appearance(recent),
                empty: await appearance(emptyTitle), summary: await appearance(summary), spacing
            };
            console.log('empty sidebar appearance', width, JSON.stringify(metrics));
            const textColor = hasTouch ? 'rgb(255, 255, 255)' : 'rgb(24, 23, 27)';
            const mutedColor = hasTouch ? 'rgb(161, 161, 170)' : 'rgb(89, 86, 96)';
            expect(metrics).toEqual({
                heading: ['18px', '24px', '600', textColor],
                recent: ['12px', '16px', '400', mutedColor],
                empty: ['16px', '22px', '400', textColor],
                summary: ['14px', '20px', '400', mutedColor],
                spacing: [56, 110]
            });
            expect(mockApi.calls('GET', listPath)).toHaveLength(failedReads + 1);
            expect(mockApi.writes()).toEqual([]);
            const defaultSemantics = {
                heading: await historyDrawer(page).getByRole('heading', { name: sidebarTitle, exact: true }).count(),
                status: await status.count(),
                summaryInStatus: await status.getByText(noData, { exact: true }).count()
            };
            const filter = sidebar.getByRole('combobox', {
                name: label('chat.filterByProject', '按项目筛选'), exact: true
            });
            if (hasTouch) await filter.tap(); else await filter.press('Enter');
            const project = page.getByRole('option', { name: book.name, exact: true });
            if (hasTouch) await project.tap(); else await project.click();
            await expect(summary).toHaveCount(0);
            await expect(emptyTitle).toBeVisible();
            await expect.poll(() => mockApi.calls('GET', listPath).at(-1)?.query)
                .toBe(`?limit=20&offset=0&project_id=${book.id}&group_by_project=1`);
            expect(mockApi.calls('GET', listPath)).toHaveLength(failedReads + 2);
            expect(mockApi.writes()).toEqual([]);
            const projectSemantics = { status: await status.count(), summaryInStatus: await status.getByText(noData).count() };
            expect(defaultSemantics).toEqual({ heading: 1, status: 1, summaryInStatus: 1 });
            expect(projectSemantics).toEqual({ status: 1, summaryInStatus: 0 });
        });
    });
}
