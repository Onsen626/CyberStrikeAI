import { expect, test, visit, paginationLabel } from './fixtures.mjs';

const endpoint = '/api/agent-loop/tasks';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/batch-tasks', endpoint]);
const name = number => '馆藏校对 ' + String(number).padStart(2, '0');
const records = Array.from({ length: 23 }, (_, i) => ({
    runId: 'catalog-record-' + (i + 1),
    conversationId: i === 0 ? '' : 'reading room/' + (i + 1),
    title: name(i + 1),
    status: i === 10 ? 'catalog_review' : 'running',
    startedAt: '2026-05-02T08:00:00Z'
}));

test.use({ appPermissions: ['auth:self', 'tasks:read'] });

async function open(page, mockApi, rows) {
    await page.route('**/api/**', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && allowed.has(path)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', endpoint, () => ({ json: { tasks: rows } }));
    return visit(page, 'tasks?tab=live');
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`read-only task records preserve paging and refresh at ${width}px`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        await page.clock.install({ time: new Date('2026-12-03T20:00:00Z') });
        await page.addInitScript(() => {
            const push = history.pushState;
            window.interceptedConversation = '';
            history.pushState = function (state, title, target) {
                const hash = new URL(target ?? location.href, location.href).hash;
                if (hash.startsWith('#/chat?')) {
                    window.interceptedConversation = hash;
                    return;
                }
                return push.apply(this, arguments);
            };
        });

        const main = await open(page, mockApi, records);
        const grid = main.locator('.cs-table-scroll table');
        const row = number => grid.getByRole('row').filter({ hasText: name(number) });
        const view = item => item.getByRole('button', { name: '查看对话', exact: true });
        const range = (first, last) => main.getByText(`显示第 ${first} 条-第 ${last} 条，共 23 条`, { exact: true });
        const reads = () => mockApi.calls('GET', endpoint);
        const next = main.getByRole('button', { name: paginationLabel('next'), exact: true });
        await expect(view(grid)).toHaveCount(10);
        await expect(grid).toHaveRole('grid');
        await expect(row(1).getByText('执行中', { exact: true })).toBeVisible();
        await expect(view(row(1))).toBeDisabled();
        await expect(range(1, 10)).toBeVisible({ timeout: 1500 });
        await page.evaluate(() => document.fonts.ready);

        const geometry = await grid.evaluate(table => ({
            page: document.documentElement.scrollWidth, width: table.offsetWidth,
            viewport: table.closest('.cs-table-scroll').clientWidth,
            columns: [...table.tHead.rows[0].cells].map(cell => cell.offsetWidth),
            head: table.tHead.rows[0].offsetHeight, row: table.tBodies[0].rows[0].offsetHeight,
        }));
        console.log('Live table geometry', width, JSON.stringify(geometry));
        expect(geometry.page).toBe(width);
        expect(geometry.columns.slice(1)).toEqual([110, 230, 165, 110, 112]);
        expect(geometry.head).toBe(38);
        expect(geometry.row).toBeGreaterThanOrEqual(73);
        if (width === 390) expect(geometry.width).toBeGreaterThan(geometry.viewport);

        const button = view(row(2));
        await button.focus();
        await page.keyboard.press('Tab');
        await expect(view(row(3))).toBeFocused();
        await button.press('Enter');
        await expect.poll(() => page.evaluate(() => window.interceptedConversation)).toBe('#/chat?conversation=reading%20room%2F2');
        await expect(page).toHaveURL(/#\/tasks\?tab=live$/);

        const initialReads = reads().length;
        await next.press('Enter');
        await expect(range(11, 20)).toBeVisible({ timeout: 1500 });
        await expect(row(11).getByText('catalog_review', { exact: true })).toBeVisible();
        expect(reads()).toHaveLength(initialReads);

        await page.clock.fastForward(6000);
        await expect.poll(() => reads().length).toBe(initialReads + 1);
        await expect(range(1, 10)).toBeVisible({ timeout: 1500 });

        const size = main.getByRole('combobox').filter({ hasText: '每页条数：10' });
        await size.press('Enter');
        await page.getByRole('option', { name: /每页条数：20$/ }).click();
        await expect(range(1, 20)).toBeVisible({ timeout: 1500 });
        await next.press('Enter');
        await expect(range(21, 23)).toBeVisible({ timeout: 1500 });
        const refresh = main.locator('.cs-section-card').filter({ has: page.locator('.cs-table-scroll table') })
            .getByRole('button', { name: 'refresh 刷新', exact: true });
        await refresh.press('Enter');
        await expect.poll(() => reads().length).toBe(initialReads + 2);
        await expect(range(1, 10)).toBeVisible({ timeout: 1500 });
        expect(reads().every(({ query }) => query === '')).toBe(true);
        expect(mockApi.writes()).toEqual([]);
    });
}

test('empty task records show their message without pagination controls', async ({ page, mockApi }) => {
    const main = await open(page, mockApi, []);
    await expect(main.getByText('当前没有符合条件的任务', { exact: true })).toBeVisible();
    await expect(main.getByRole('button', { name: paginationLabel('next'), exact: true })).toHaveCount(0);
    await expect(main.getByText('每页条数：10', { exact: true })).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
});
