import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

const list = '/api/monitor', stats = list + '/stats', timeline = list + '/calls-timeline';
const allowed = new Set([list, stats, timeline, '/api/auth/validate', '/api/notifications/summary']);
const title = number => '河畔馆藏 ' + String(number).padStart(2, '0');
const records = Array.from({ length: 67 }, (_, index) => ({
    id: 'catalog-entry-' + (index + 1),
    toolName: title(index + 1),
    status: index === 1 ? 'running' : 'completed',
    startTime: '2026-11-01T08:00:00Z',
    duration: 150_000_000
}));
const query = (page, size, tool) => ({ page: String(page), page_size: String(size), ...(tool && { tool }) });
const summary = { totalCalls: 67, successCalls: 66, runningCalls: 1, toolCount: 0 };
const view = label('mcpMonitor.viewDetail', '查看详情');

test.use({ appPermissions: ['auth:self', 'mcp:read', 'monitor:read'], reducedMotion: 'reduce' });

async function open(page, mockApi, width, theme) {
    await page.clock.install();
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', list, (_entry, url) => {
        const page = Number(url.searchParams.get('page'));
        const size = Number(url.searchParams.get('page_size'));
        const term = url.searchParams.get('tool') || '';
        const matching = records.filter(record => record.toolName.includes(term));
        return { json: { executions: matching.slice((page - 1) * size, page * size), total: matching.length, summary } };
    });
    mockApi.respond('GET', stats, { json: { summary, topTools: [] } });
    mockApi.respond('GET', timeline, { json: { summary: {}, points: [] } });
    const main = await visit(page, 'mcp-monitor?source=library');
    const table = main.getByRole('grid').filter({ has: page.getByRole('columnheader', { name: label('mcpMonitor.columnStatus'), exact: true }) });
    await expect(table.getByRole('button', { name: view, exact: true })).toHaveCount(20);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 100));
    return { main, table };
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`monitor table at ${width}px keeps page reads and cross-page selection`, async ({ page, mockApi }) => {
        const { main, table } = await open(page, mockApi, width, theme);
        const rows = table.locator('tbody').getByRole('row');
        const row = number => rows.filter({ has: page.getByText(title(number), { exact: true }) });
        const checkbox = number => row(number).getByRole('checkbox');
        const header = table.locator('thead').getByRole('checkbox');
        const size = main.locator('.semi-table-pagination-outer, .cs-fluid-table-pagination').getByRole('combobox');
        const batch = main.getByRole('button', { name: '批量删除', exact: true });
        const selected = number => main.getByText(`已选择 ${number} 项`, { exact: true });
        const requests = () => mockApi.calls('GET', list).map(call => Object.fromEntries(new URLSearchParams(call.query)));
        const go = n => main.getByRole('button', { name: paginationLabel('page', n), exact: true }).click();
        const range = (first, last) => main.getByText(`显示第 ${first} 条-第 ${last} 条，共 67 条`, { exact: true });
        await expect(range(1, 20)).toBeVisible();
        await expect(main.getByText('总页数：4', { exact: true })).toBeVisible();
        const geometry = await table.evaluate(el => {
            const head = el.tHead.rows[0], body = el.tBodies[0].rows[0];
            const frame = el.closest('.cs-table-scroll');
            const scroller = [el.parentElement, el.parentElement.parentElement, frame].find(node =>
                node.scrollWidth > node.clientWidth && /auto|scroll/.test(getComputedStyle(node).overflowX));
            const x = row => Math.round(row.cells[0].getBoundingClientRect().x);
            const before = [x(head), x(body)];
            if (scroller) scroller.scrollLeft = 180;
            const shift = [x(head) - before[0], x(body) - before[1]];
            if (scroller) scroller.scrollLeft = 0;
            return {
                columns: [...head.cells].map(cell => cell.offsetWidth),
                heights: [head.offsetHeight, body.offsetHeight, el.tBodies[0].rows[1].offsetHeight],
                table: el.offsetWidth, visible: frame.clientWidth, page: document.documentElement.scrollWidth, shift
            };
        });
        console.log('monitor-table geometry', width, JSON.stringify(geometry));
        expect(geometry).toEqual(width === 1440
            ? { columns: [48, 440, 110, 180, 110, 230], heights: [38, 57, 57], table: 1118, visible: 1118, page: 1440, shift: [0, 0] }
            : { columns: [48, 45, 110, 180, 110, 230], heights: [58, 159, 159], table: 723, visible: 324, page: 390, shift: [-180, -180] });
        await expect(row(2).getByRole('button', { name: '终止', exact: true })).toBeDisabled();
        await expect(row(1).getByRole('button', { name: '删除', exact: true })).toBeDisabled();

        const otherReads = () => [stats, timeline].map(path => mockApi.calls('GET', path).length);
        const beforeRefresh = requests().length;
        const sideReads = otherReads();
        await main.locator('.cs-table-toolbar').getByRole('button', { name: 'refresh 刷新', exact: true }).press('Enter');
        await expect.poll(() => requests().slice(beforeRefresh)).toEqual([query(1, 20)]);
        await expect(header).toBeEnabled();
        expect(otherReads()).toEqual(sideReads);

        const beforeSelect = requests().length;
        await checkbox(1).press('Space');
        await expect(checkbox(1)).toBeChecked();
        await expect(selected(1)).toBeVisible();
        await expect(batch).toBeDisabled();
        await expect.poll(() => header.evaluate(el => Boolean(el.indeterminate ||
            el.getAttribute('aria-checked') === 'mixed' || el.closest('.semi-checkbox-indeterminate')))).toBe(true);
        await checkbox(1).focus();
        await page.keyboard.press('Tab');
        await expect(row(1).getByRole('button', { name: view, exact: true })).toBeFocused();
        expect(requests()).toHaveLength(beforeSelect);

        await go(2);
        await expect.poll(() => requests().at(-1)).toEqual(query(2, 20));
        await expect(range(21, 40)).toBeVisible();
        await expect(checkbox(21)).not.toBeChecked();
        const beforePageSelection = requests().length;
        await header.press('Space');
        await expect(selected(21)).toBeVisible();
        await expect(header).toBeChecked();
        await header.press('Space');
        await expect(selected(1)).toBeVisible();
        await expect(header).not.toBeChecked();
        expect(requests()).toHaveLength(beforePageSelection);
        await go(1);
        await expect(checkbox(1)).toBeChecked();

        await go(4);
        await expect.poll(() => requests().at(-1)).toEqual(query(4, 20));
        await expect(range(61, 67)).toBeVisible();
        const beforeSize = requests().length;
        await size.scrollIntoViewIfNeeded();
        await size.click();
        await page.clock.runFor(100);
        await expect(page.getByRole('option')).toHaveText(['每页条数：20', '每页条数：50', '每页条数：100']);
        await page.getByRole('option').filter({ hasText: /^每页条数：50$/ }).click();
        await expect(size).toHaveText('每页条数：50');
        await expect.poll(() => requests().slice(beforeSize)).toEqual([query(2, 50)]);
        console.log('monitor-table size change', width, JSON.stringify(requests().slice(beforeSize)));
        await expect(range(51, 67)).toBeVisible();
        await expect(row(61)).toBeVisible();
        await expect(selected(1)).toBeVisible();

        const search = main.getByPlaceholder(label('mcp.toolSearchPlaceholder'), { exact: true });
        await search.fill('未登记的馆藏');
        await page.clock.runFor(350);
        await expect.poll(() => requests().at(-1)).toEqual(query(1, 50, '未登记的馆藏'));
        await expect(main.getByText(label('mcpMonitor.noExecutions'), { exact: true })).toBeVisible();
        await expect(selected(1)).toHaveCount(0);
        await expect(size).toHaveCount(0);
        await expect(main.getByRole('button', { name: paginationLabel('next'), exact: true })).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
        await expect(page).toHaveURL(/#\/mcp-monitor\?source=library$/);
    });
}

test('the monitor selection controls have names for the current page and individual records', async ({ page, mockApi }) => {
    const { table } = await open(page, mockApi, 1440, 'light');
    await expect(table.locator('thead').getByRole('checkbox', { name: '全选本页', exact: true })).toBeVisible({ timeout: 1500 });
    await expect(table.getByRole('row').filter({ hasText: title(1) })
        .getByRole('checkbox', { name: title(1), exact: true })).toBeVisible();
    expect(mockApi.writes()).toEqual([]);
});
