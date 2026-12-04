import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

const catalog = '/api/workflows';
const pending = catalog + '/runs/pending';
const path = id => catalog + '/' + encodeURIComponent(id);
const wideName = '馆藏说明：' + '地方志与纸本文献登记'.repeat(12);
const graph = {
    nodes: [
        { id: 'catalog-start', type: 'start', label: '登记开始' },
        { id: 'catalog-note', type: 'archive_note', label: wideName },
        { id: 'catalog-end', type: 'end', label: '' },
    ],
    edges: [{ id: 'route-a', source: 'catalog-start', target: 'catalog-note', label: '纸本资料' },
        { id: 'route-b', source: 'catalog-note', target: 'catalog-end' }]
};
const baseRecord = { enabled: true, version: 2, updated_at: '2026-11-01T08:00:00Z', description: '虚构馆藏记录' };
const records = [
    { ...baseRecord, id: 'library record #1', name: '馆藏登记样例', graph_json: JSON.stringify(graph) },
    { ...baseRecord, id: 'library-empty', name: '空馆藏样例', graph_json: JSON.stringify({ nodes: [], edges: [] }) },
    { ...baseRecord, id: 'library-invalid', name: '馆藏修订样例', graph_json: '{' }
];
const base = 'workflows?source=library&tab=list';
const detailUrl = id => base + '&id=' + encodeURIComponent(id);
const title = label('workflows.nodeProperties', '节点属性');
const head = '.semi-sidesheet-header, .cs-fluid-drawer-header';
const body = '.semi-sidesheet-body, .cs-fluid-drawer-body';
const footer = '.semi-sidesheet-footer, .cs-fluid-drawer-footer';
const mask = '.semi-sidesheet-mask, .cs-fluid-drawer-backdrop';
const allowed = new Set([catalog, pending, '/api/auth/validate', '/api/notifications/summary', ...records.map(record => path(record.id))]);

test.use({ appPermissions: ['auth:self', 'workflow:read'] });

async function open(page, mockApi, width, theme, url = base) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', catalog, { json: { workflows: records } });
    mockApi.respond('GET', pending, { json: { runs: [] } });
    for (const record of records) mockApi.respond('GET', path(record.id), { json: { workflow: record } });
    return visit(page, url);
}

const locationParams = page => Object.fromEntries(new URLSearchParams(new URL(page.url()).hash.split('?')[1]));

async function observeClose(page) {
    await page.evaluate(selector => {
        window.workflowClose = new Promise((resolve, reject) => {
            document.addEventListener('click', () => {
                const deadline = performance.now() + 1500;
                const sample = () => {
                    const params = new URLSearchParams(location.hash.split('?')[1]);
                    if (params.has('id') || getComputedStyle(document.body).overflowY === 'hidden') {
                        if (performance.now() >= deadline) return reject(new Error('Workflow drawer remained open'));
                        requestAnimationFrame(sample);
                        return;
                    }
                    const overlay = document.querySelector(selector);
                    resolve({ mounted: Boolean(overlay), hitsOverlay: !!overlay && document.elementFromPoint(16, 160) === overlay });
                };
                requestAnimationFrame(sample);
            }, { once: true, capture: true });
        });
    }, mask);
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`workflow detail at ${width}px preserves its read-only nodes, links and close behavior`, async ({ page, mockApi }) => {
        const main = await open(page, mockApi, width, theme);
        const trigger = main.getByRole('row').filter({ hasText: records[0].name }).getByRole('button', { name: '详情', exact: true });
        expect(mockApi.calls('GET', path(records[0].id))).toHaveLength(0);
        await trigger.press('Enter');
        const panel = page.getByRole('dialog');
        const table = panel.getByRole('grid');
        await expect(panel.getByRole('heading', { name: records[0].name })).toBeVisible();
        await expect.poll(() => locationParams(page)).toEqual({ source: 'library', tab: 'list', id: records[0].id });
        await expect(trigger).toBeFocused();
        await expect(panel.getByText(title, { exact: true })).toBeVisible();
        await expect(table.getByRole('columnheader')).toHaveText(['节点', '类型', '名称']);
        const rows = table.locator('tbody').getByRole('row');
        await expect(rows).toHaveCount(3);
        await expect(rows.nth(0).getByRole('gridcell')).toHaveText(['catalog-start', '开始', '登记开始']);
        await expect(rows.nth(1).getByRole('gridcell')).toHaveText(['catalog-note', 'archive_note', wideName]);
        const name = rows.nth(1).getByText(wideName, { exact: true });
        await expect(name).toHaveAttribute('title', wideName);
        await expect(rows.nth(2).getByRole('gridcell')).toHaveText(['catalog-end', '结束', '—']);
        await expect(panel.getByText('连线（2）', { exact: true })).toBeVisible();
        await expect(panel.getByRole('listitem')).toHaveText([
            /catalog-start → catalog-note.*纸本资料/,
            'catalog-note → catalog-end'
        ]);
        await expect(panel.getByRole('button', { name: paginationLabel('next'), exact: true })).toHaveCount(0);
        await expect(panel.getByRole('button', { name: '编辑', exact: true })).toBeDisabled();
        await expect(panel.getByRole('button', { name: '删除工作流', exact: true })).toBeDisabled();
        await expect(panel.getByRole('button', { name: '导出', exact: true })).toBeEnabled();
        const raw = panel.getByRole('button', { name: '展开', exact: true });
        await expect(raw).toHaveAttribute('aria-expanded', 'false');
        await raw.press('Enter');
        await expect(panel.locator('pre')).toContainText('"catalog-note"');
        await page.keyboard.press('Escape');
        await expect(panel).toBeVisible();

        await expect.poll(() => panel.evaluate(el => Math.round(el.getBoundingClientRect().right))).toBe(width);
        const cell = rows.nth(1).getByRole('gridcell').nth(1);
        const typeWidth = await cell.getByText('archive_note', { exact: true }).evaluate(el => {
            const range = document.createRange();
            range.selectNodeContents(el);
            // The badge has 8px padding on each side and the cell has 16px.
            return Math.round(range.getBoundingClientRect().width + 48);
        });
        const tableWidth = 160 + typeWidth + 1782;
        const geometry = await panel.evaluate((el, parts) => {
            const table = el.querySelector('table');
            const scroller = table.closest('.semi-table-body, .cs-table-scroll');
            const first = [table.tHead.rows[0].cells[0], table.tBodies[0].rows[0].cells[0]];
            const before = first.map(cell => Math.round(cell.getBoundingClientRect().x));
            scroller.scrollLeft = 180;
            const shift = first.map((cell, index) => Math.round(cell.getBoundingClientRect().x) - before[index]);
            scroller.scrollLeft = 0;
            return {
                shell: parts.map(selector => el.querySelector(selector).offsetHeight),
                drawer: [el.offsetWidth, el.offsetHeight], table: table.offsetWidth,
                scroll: [scroller.clientWidth, scroller.scrollWidth, document.documentElement.scrollWidth],
                shift,
                columns: [...table.tHead.rows[0].cells].map(cell => cell.offsetWidth),
                rows: [table.tHead.rows[0].offsetHeight, ...[...table.tBodies[0].rows].map(row => row.offsetHeight)]
            };
        }, [head, body, footer]);
        console.log('workflow-detail geometry', width, JSON.stringify(geometry));
        expect(geometry).toEqual({
            shell: [68, 752, 80], drawer: [Math.min(760, width), 900], table: tableWidth,
            scroll: [width === 1440 ? 712 : 342, tableWidth, width], shift: [-180, -180],
            columns: [160, typeWidth, 1782], rows: [38, 37, 37, 37]
        });
        const reads = mockApi.calls('GET', path(records[0].id));
        console.log('workflow-detail reads', width, reads.length);
        expect(reads).toHaveLength(2);

        const close = panel.locator(footer).getByRole('button', { name: '关闭', exact: true });
        await close.focus();
        await page.keyboard.press('Tab');
        await expect.poll(() => page.evaluate(() => document.activeElement.tagName)).toBe('BODY');
        await observeClose(page);
        await close.click();
        const closing = await page.evaluate(() => window.workflowClose);
        expect(closing.mounted).toBe(true);
        if (width === 1440) expect(closing.hitsOverlay).toBe(true);
        await expect(page.locator(mask)).toHaveCount(0);
        await expect(panel).toHaveCount(0);
        expect(locationParams(page)).toEqual({ source: 'library', tab: 'list' });
        expect(mockApi.calls('GET', path(records[0].id))).toHaveLength(reads.length);
        expect(mockApi.writes()).toEqual([]);
    });
}

test('workflow detail keeps an invalid graph readable without a node list', async ({ page, mockApi }) => {
    await open(page, mockApi, 1440, 'light', detailUrl(records[2].id));
    const panel = page.getByRole('dialog');
    await expect(panel.getByText(/^graph 解析失败/)).toBeVisible();
    await expect(panel.getByRole('grid')).toHaveCount(0);
    await panel.getByRole('button', { name: '展开', exact: true }).press('Enter');
    await expect(panel.locator('pre')).toContainText('"raw": "{"');
    await panel.locator(head).getByRole('button').click();
    await expect(page.locator(mask)).toHaveCount(0);
    expect(locationParams(page)).toEqual({ source: 'library', tab: 'list' });
    expect(mockApi.writes()).toEqual([]);
});

test('an empty node list is named by its visible section and keeps the compact empty row', { tag: '@mobile' }, async ({ page, mockApi }) => {
    await open(page, mockApi, 390, 'dark', detailUrl(records[1].id));
    const panel = page.getByRole('dialog');
    const grid = panel.getByRole('grid');
    const empty = panel.getByText('图内没有节点', { exact: true });
    await expect(empty).toBeVisible();
    await expect(panel.getByText('暂无连线', { exact: true })).toBeVisible();
    const size = await empty.evaluate(el => {
        const placeholder = el.closest('.semi-table-placeholder, [data-slot="table-empty"]');
        return [placeholder.offsetWidth, placeholder.offsetHeight, getComputedStyle(el).fontSize];
    });
    console.log('workflow-detail empty', JSON.stringify(size));
    expect(size).toEqual([342, 53, '12px']);
    await expect(grid).toHaveAccessibleName(title, { timeout: 1500 });
    await expect(panel).toHaveAccessibleName(records[1].name);
    expect(mockApi.writes()).toEqual([]);
});
