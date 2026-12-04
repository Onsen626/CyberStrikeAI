import { expect, test, visit } from './fixtures.mjs';

const endpoint = '/api/multi-agent/markdown-agents';
const permitted = new Set(['/api/auth/validate', '/api/notifications/summary', endpoint]);
const title = number => '馆藏目录 ' + String(number).padStart(2, '0');
const records = Array.from({ length: 23 }, (_, index) => ({
    name: title(index + 1), id: 'library-' + (index + 1),
    filename: `library-${index + 1}.md`, description: '纸质馆藏目录', kind: 'sub'
}));

test.use({ appPermissions: ['auth:self', 'agents:read'] });

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`catalog table retains record ranges, empty search and focus at ${width}px`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/api/**', route => {
            const request = route.request();
            const path = new URL(request.url()).pathname;
            if (request.method() === 'GET' && permitted.has(path)) return route.fallback();
            mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', endpoint, { json: { agents: records } });
        const main = await visit(page, 'agents-management');
        const grid = main.locator('.cs-table-scroll table');
        const detail = () => grid.getByRole('button', { name: '详情', exact: true });
        await expect(detail()).toHaveCount(20);
        const initialReads = mockApi.calls('GET', endpoint).length;
        expect(initialReads).toBeGreaterThan(0);
        await expect.soft(grid).toHaveRole('grid');
        await expect(grid.getByRole('columnheader')).toHaveText(['智能体', '类型', '描述', '操作']);
        await expect(grid.getByText(title(1), { exact: true })).toBeVisible();
        await expect(grid.getByText(title(20), { exact: true })).toBeVisible();
        await expect(grid.getByText(title(21), { exact: true })).toHaveCount(0);
        await expect.soft(main.getByText('显示第 1 条-第 20 条，共 23 条', { exact: true })).toBeVisible({ timeout: 900 });
        await expect(main.getByText('总页数：2', { exact: true })).toBeVisible();

        const layout = await grid.evaluate(table => {
            const outer = table.closest('.cs-table-scroll');
            const first = table.tBodies[0].rows[0];
            return { view: outer.clientWidth, table: table.offsetWidth,
                header: table.tHead.rows[0].offsetHeight, row: first.offsetHeight,
                columns: [...first.cells].map(cell => cell.offsetWidth),
                document: document.documentElement.scrollWidth };
        });
        console.log('Catalog table layout', width, JSON.stringify(layout));
        expect(layout.document).toBeLessThanOrEqual(width + 1);
        expect.soft(layout.columns[1]).toBe(110);
        expect.soft(layout.columns[3]).toBe(180);
        expect.soft(layout.table > layout.view).toBe(width === 390);
        if (width === 390) {
            // Two fixed action/type columns; the content columns use intrinsic text widths.
            expect(Math.abs(layout.table - 485)).toBeLessThanOrEqual(5);
            expect(Math.abs(layout.table - layout.columns.reduce((sum, value) => sum + value, 0))).toBeLessThanOrEqual(1);
        } else expect.soft(layout.table).toBe(1118);
        expect.soft(layout.header).toBe(38);
        expect.soft(layout.row).toBe(width === 390 ? 113 : 73);

        await detail().first().focus();
        await page.keyboard.press('Tab');
        await expect(detail().nth(1)).toBeFocused();
        await main.getByRole('button', { name: 'Next', exact: true }).press('Enter');
        await expect(detail()).toHaveCount(3);
        await expect(grid.getByText(title(21), { exact: true })).toBeVisible();
        await expect.soft(main.getByText('显示第 21 条-第 23 条，共 23 条', { exact: true })).toBeVisible({ timeout: 900 });

        const size = main.getByRole('combobox', { name: 'Page size selector', exact: true });
        const sizeMenu = page.getByRole('listbox');
        await size.press('Enter');
        await page.getByRole('option', { name: '每页条数：10', exact: true }).click();
        await expect(main.getByRole('button', { name: 'Page 3', exact: true })).toHaveAttribute('aria-current', 'page');
        await expect(detail()).toHaveCount(3);
        await expect(grid.getByText(title(21), { exact: true })).toBeVisible();
        await expect(sizeMenu).toBeHidden();
        await size.press('Enter');
        await page.getByRole('option', { name: '每页条数：20', exact: true }).click();
        await expect(main.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute('aria-current', 'page');

        const search = main.getByRole('textbox', { name: '搜索名称或文件名', exact: true });
        await search.fill('没有对应馆藏');
        await expect(main.getByText('暂无数据', { exact: true })).toBeVisible();
        await expect.soft(main.getByRole('button', { name: 'Next', exact: true })).toHaveCount(0, { timeout: 900 });
        await expect.soft(main.getByText('每页条数：20', { exact: true })).toHaveCount(0, { timeout: 900 });
        await search.press('ControlOrMeta+a');
        await search.press('Backspace');
        await expect(search).toBeFocused();
        await expect(grid.getByText(title(1), { exact: true })).toBeVisible();
        await expect.soft(main.getByText('显示第 1 条-第 20 条，共 23 条', { exact: true })).toBeVisible({ timeout: 900 });
        expect(mockApi.calls('GET', endpoint)).toHaveLength(initialReads);
        expect(mockApi.writes()).toEqual([]);
    });
}
