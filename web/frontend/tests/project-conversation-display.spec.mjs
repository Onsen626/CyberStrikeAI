import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

const book = { id: 'library-discussions', name: '河岸图书馆书目', description: '图书讨论目录', status: 'active' };
const detail = `/api/projects/${book.id}`;
const list = detail + '/conversations';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects',
    '/api/projects/dashboard-summary', detail, detail + '/stats', list]);
const title = label('projects.tabConversations', '关联对话');
const untitled = label('projects.untitledConversation', '未命名对话');
const marker = '馆藏读书讨论：春季书目与借阅分享';
const stamp = '2026-11-01T08:00:00Z';
const rows = [
    { id: 'book-discussion-01', title: marker, updated_at: stamp, updatedAt: '2026-12-01T08:00:00Z' },
    { id: 'book-discussion-02', title: '', updatedAt: stamp },
    { id: 'book-discussion-03', title: '诗集读书会', created_at: stamp },
    { id: 'book-discussion-04', title: '散文集读书会', createdAt: stamp },
    ...Array.from({ length: 8 }, (_, index) => ({ id: 'library-volume-' + index, title: '分卷讨论第 ' + (index + 1) + ' 册' }))
];

async function showPanel(page, mockApi, records) {
    await page.route('**/*', route => {
        const request = route.request(), { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/projects', { json: { projects: [book], total: 1 } });
    mockApi.respond('GET', '/api/projects/dashboard-summary', { json: { projects: [book] } });
    mockApi.respond('GET', detail, { json: book });
    mockApi.respond('GET', detail + '/stats', { json: {} });
    mockApi.respond('GET', list, { json: { conversations: records } });
    const main = await visit(page, `projects?id=${book.id}&tab=conversations`);
    const table = main.getByRole('table', { name: title, exact: true });
    const card = main.locator('.cs-section-card').filter({ has: page.getByRole('table', { name: title, exact: true }) });
    return { table, card };
}

const badgeSelector = '.semi-tag, .project-conversation-count';

function measure(el, selector) {
    if (selector) el = el.closest(selector);
    const style = getComputedStyle(el);
    const { width, height } = el.getBoundingClientRect();
    return {
        box: [width, height].map(v => Math.round(v * 100) / 100),
        text: [style.fontSize, style.lineHeight, style.fontWeight, style.fontFamily, style.color],
        fill: [style.backgroundColor, style.borderRadius, style.padding]
    };
}

test.afterEach(async ({ page, mockApi }) => {
    expect(mockApi.requests.filter(req => req.method !== 'GET' || !allowed.has(req.path))).toEqual([]);
    expect(mockApi.writes()).toEqual([]);
    for (const entry of mockApi.calls('GET', list)) expect(new URLSearchParams(entry.query).get('limit')).toBe('100');
    await expect(page).toHaveURL(/\/projects\?id=library-discussions&tab=conversations$/);
});

for (const [width, theme, writeProject, writeChat] of [[1440, 'light', true, false], [390, 'dark', false, true]]) {
    test.describe(`${width}px ${theme}`, () => {
        test.use({ appPermissions: ['auth:self', 'project:read', ...(writeProject ? ['project:write'] : []), ...(writeChat ? ['chat:write'] : [])] });
        test('shows ordinary discussion metadata, with client pagination and zero conversation actions', async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme: theme });
            const { table, card } = await showPanel(page, mockApi, rows);
            const badge = card.locator('.cs-card-extra').getByText('12', { exact: true });
            const row = record => table.getByRole('row').filter({ has: page.getByText(record.id, { exact: true }) });
            const first = row(rows[0]);
            const link = first.getByRole('button', { name: marker, exact: true });
            const open = first.getByRole('button', { name: label('projects.open', '打开'), exact: true });
            const promote = first.getByRole('button', { name: label('projects.promoteAttackChain', '沉淀攻击链'), exact: true });
            const unbind = first.getByRole('button', { name: label('projects.unbind', '解绑'), exact: true });
            await expect(badge).toBeVisible();
            await expect(badge).not.toHaveAttribute('tabindex');
            await expect(link).toHaveAttribute('title', marker);
            await expect(row(rows[1]).getByRole('button', { name: untitled, exact: true })).toHaveAttribute('title', rows[1].id);
            const timestamp = new Date(stamp).toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' });
            for (const record of rows.slice(0, 4)) await expect(row(record).getByRole('cell').nth(2)).toHaveText(timestamp);
            const date = first.getByText(timestamp, { exact: true });
            const id = first.locator('code').getByText(rows[0].id, { exact: true });
            const display = await Promise.all([
                link.evaluate(measure), date.evaluate(measure), id.evaluate(measure),
                badge.evaluate(measure), badge.evaluate(measure, badgeSelector)
            ]);
            console.log('display metrics', width, JSON.stringify(display));
            expect(display.map(item => item.text.slice(0, 2))).toEqual([
                ['13px', '20px'], ['12px', '16px'], ['12px', '16px'], ['12px', '16px'], ['12px', '16px']
            ]);
            expect(display[0].box).toEqual(width === 1440 ? [84, 60] : [26, 180]);
            expect(display[4].box[1]).toBe(20);
            expect(await promote.isEnabled()).toBe(writeProject);
            expect(await unbind.isEnabled()).toBe(writeChat);
            await link.focus();
            await expect(link).toBeFocused();
            await link.press('Tab');
            await expect(open).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(link).toBeFocused();

            await expect(table.locator('tbody tr')).toHaveCount(10);
            const before = mockApi.calls('GET', list).length;
            await card.getByRole('button', { name: paginationLabel('next'), exact: true }).press('Enter');
            await expect(table.locator('tbody tr')).toHaveCount(2);
            await expect(row(rows[11]).getByRole('cell').nth(2)).toHaveText('—');
            await expect(badge).toHaveText('12');
            await card.getByRole('button', { name: paginationLabel('previous'), exact: true }).press('Enter');
            await expect(table.locator('tbody tr')).toHaveCount(10);
            await expect(link).toBeVisible();
            expect(mockApi.calls('GET', list)).toHaveLength(before);
            await expect(page.getByRole('dialog')).toHaveCount(0);
        });
    });
}

test.describe('empty read-only discussion list', () => {
    test.use({ appPermissions: ['auth:self', 'project:read'] });
    test('keeps the empty message and zero-count badge', async ({ page, mockApi }) => {
        const { table, card } = await showPanel(page, mockApi, []);
        await expect(table.getByText(label('projects.noBoundConversations', '暂无绑定对话；在对话页选择本项目即可关联'), { exact: true })).toBeVisible();
        const badge = card.locator('.cs-card-extra').getByText('0', { exact: true });
        await expect(badge).toBeVisible();
        const metrics = await badge.evaluate(measure, badgeSelector);
        console.log('empty badge metrics', JSON.stringify(metrics));
        expect(metrics.box[1]).toBe(20);
        expect(mockApi.calls('GET', list).length).toBeGreaterThan(0);
    });
});

test.describe('read-only discussion refresh', () => {
    test.use({ appPermissions: ['auth:self', 'project:read'] });
    test('keeps table rows and keyboard focus while reading', async ({ page, mockApi }) => {
        const { card, table } = await showPanel(page, mockApi, [rows[0]]);
        const record = table.getByText(marker, { exact: true });
        const refresh = card.getByRole('button', { name: label('common.refresh', '刷新'), exact: true });
        await expect(record).toBeVisible();
        const reads = () => mockApi.calls('GET', list);
        const initial = reads().length;
        let release;
        const held = new Promise(resolve => { release = resolve; });
        mockApi.respond('GET', list, async () => {
            await held;
            return { json: { conversations: [rows[0]] } };
        });

        try {
            await refresh.click();
            await expect.poll(() => reads().length).toBe(initial + 1);
            await expect(table).toHaveAttribute('aria-busy', 'true');
            await expect(record).toBeVisible();
            await expect(refresh).toBeEnabled({ timeout: 1500 });
            await expect(refresh).toBeFocused();
            for (const [index, key] of ['Enter', 'Space'].entries()) {
                await page.keyboard.press(key);
                await expect.poll(() => reads().length).toBe(initial + 2 + index);
            }
            const box = await refresh.boundingBox();
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
            expect(reads()).toHaveLength(initial + 3);
        } finally {
            release();
        }

        await expect(table).toHaveAttribute('aria-busy', 'false');
        await expect(record).toBeVisible();
    });
});
