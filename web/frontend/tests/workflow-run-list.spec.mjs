import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

const list = '/api/workflows/runs/pending';
const stamp = '2026-05-02T08:00:00Z';
const index = n => String(n).padStart(2, '0');
const records = Array.from({ length: 13 }, (_, i) => ({
    id: `catalog-${index(i + 1)}`,
    workflow_id: `馆藏校对 ${index(i + 1)}`,
    conversation_id: i === 0 ? '' : `reading-${index(i + 1)}`,
    status: i === 10 ? 'catalog_review' : 'awaiting_hitl',
    pending_hitl_node_id: 'catalog-index-review',
    started_at: stamp,
}));
const detail = '/api/workflows/runs/catalog-12';
const permitted = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/workflows', list, detail, detail + '/replay']);

// These cases control the polling clock. Drawer animation has separate real-clock coverage.
test.use({ appPermissions: ['auth:self', 'workflow:read'], reducedMotion: 'reduce' });

async function open(page, mockApi, entries) {
    await page.route('**/api/**', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && permitted.has(path)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/workflows', { json: { workflows: [] } });
    mockApi.respond('GET', list, { json: { runs: entries } });
    mockApi.respond('GET', detail, { json: { run: records[11], nodeRuns: [] } });
    mockApi.respond('GET', detail + '/replay', { json: { steps: [] } });
    return visit(page, 'workflows?tab=runs');
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`read-only runs keep records, pagination and detail entry at ${width}px`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.clock.install();
        const main = await open(page, mockApi, records);
        const grid = main.locator('.cs-table-scroll table');
        const row = value => grid.getByRole('row').filter({ hasText: value });
        const actions = grid.getByRole('button', { name: '详情', exact: true });
        await expect(actions).toHaveCount(10);
        await expect.soft(grid).toHaveRole('grid');
        await expect(grid.getByRole('columnheader')).toHaveText(['运行', '工作流', '会话', '状态', '待审批节点', '开始时间', '操作']);
        await expect(row('catalog-01').getByText('—', { exact: true })).toBeVisible();
        await expect(row('catalog-01').getByText('等待审批', { exact: true })).toBeVisible();
        await expect.soft(main.getByText('显示第 1 条-第 10 条，共 13 条', { exact: true })).toBeVisible({ timeout: 900 });
        const geometry = await grid.evaluate(table => ({
            viewport: table.closest('.cs-table-scroll').clientWidth, width: table.offsetWidth,
            headers: [...table.tHead.rows[0].cells].map(cell => cell.offsetWidth),
            head: table.tHead.rows[0].offsetHeight, body: table.tBodies[0].rows[0].offsetHeight,
            page: document.documentElement.scrollWidth
        }));
        console.log('Run table geometry', width, JSON.stringify(geometry));
        expect(geometry.page).toBeLessThanOrEqual(width + 1);
        expect.soft(geometry.width).toBe(1165);
        expect.soft(geometry.headers).toEqual([190, 200, 220, 110, 160, 165, 120]);
        expect.soft(geometry.head).toBe(38);
        expect.soft(geometry.body).toBe(75);

        const reads = () => mockApi.calls('GET', list);
        const initialReads = reads().length;
        await main.getByRole('button', { name: paginationLabel('next'), exact: true }).press('Enter');
        await expect(actions).toHaveCount(3);
        await expect(row('catalog-11').getByText('catalog_review', { exact: true })).toBeVisible();
        await expect.soft(main.getByText('显示第 11 条-第 13 条，共 13 条', { exact: true })).toBeVisible({ timeout: 900 });
        expect(reads()).toHaveLength(initialReads);

        const id = row('catalog-12').getByRole('button', { name: 'catalog-12', exact: true });
        const view = row('catalog-12').getByRole('button', { name: '详情', exact: true });
        await id.focus();
        await page.keyboard.press('Tab');
        await expect(view).toBeFocused();
        await page.clock.fastForward(15000);
        await expect.poll(() => reads().length).toBe(initialReads + 1);
        await expect(actions).toHaveCount(10, { timeout: 1500 });
        await expect(main.getByText('显示第 1 条-第 10 条，共 13 条', { exact: true })).toBeVisible();
        await main.getByRole('button', { name: paginationLabel('next'), exact: true }).press('Enter');
        await expect(actions).toHaveCount(3);
        await view.press('Enter');
        await expect(page).toHaveURL(/tab=runs&run=catalog-12$/);
        const dialog = page.getByRole('dialog', { name: label('workflows.dryRunTrace', '试运行轨迹'), exact: true });
        await expect(dialog.getByText('暂无节点执行记录', { exact: true })).toBeVisible();
        await expect(dialog.getByRole('button', { name: /^(通过|拒绝)$/ })).toHaveCount(0);
        await dialog.getByRole('button', { name: '关闭', exact: true }).filter({ hasText: '关闭' }).click();
        await expect(page).toHaveURL(/#\/workflows\?tab=runs$/);
        await expect(dialog).toBeHidden();
        await expect(actions).toHaveCount(3);
        expect(mockApi.writes()).toEqual([]);
    });
}

test('empty runs show their message without pagination controls', async ({ page, mockApi }) => {
    const main = await open(page, mockApi, []);
    await expect(main.getByText('当前没有等待审批的工作流运行', { exact: true })).toBeVisible();
    await expect(main.getByRole('button', { name: paginationLabel('next'), exact: true })).toHaveCount(0, { timeout: 900 });
    await expect(main.getByText('每页条数：10', { exact: true })).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
});
