import { expect, label, test, visit } from './fixtures.mjs';

const roleName = number => '馆藏角色 ' + String(number).padStart(2, '0');
const catalogRoles = [
    ...Array.from({ length: 22 }, (_, index) => {
        const number = 22 - index;
        return {
            name: roleName(number),
            description: number === 7 ? '借阅馆员只读名录' : '地方志馆藏目录',
            workflow_id: number === 8 ? 'CATALOG-INDEX' : '',
            tools: [],
            enabled: number !== 2
        };
    }),
    { name: '默认', description: '馆藏目录默认读者', tools: [], enabled: true }
];
const allowedReads = ['/api/auth/validate', '/api/notifications/summary', '/api/roles'];
test.use({ appPermissions: ['auth:self', 'roles:read'] });

async function open(page, mockApi, width) {
    await page.setViewportSize({ width, height: 900 });
    await page.route('**/api/**', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && allowedReads.includes(path)) return route.fallback();
        mockApi.unexpected.push(request.method() + ' ' + path);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/roles', { json: { roles: catalogRoles } });
    const main = await visit(page, 'roles-management');
    const table = main.locator('.cs-table-scroll table');
    const rows = table.locator('tbody tr');
    await expect(rows).toHaveCount(20);
    await expect(main.getByRole('heading', { name: label('roles.title', '角色管理') })).toBeVisible();
    await expect(table.getByRole('columnheader')).toHaveText(['角色', '工具', '工作流']);
    await expect(main.getByRole('button', { name: /新建角色|编辑|删除/ })).toHaveCount(0);

    const search = main.getByPlaceholder('搜索角色名称');
    const toolbar = main.locator('.cs-table-toolbar');
    const rolesReads = () => mockApi.calls('GET', '/api/roles').length;
    const initialReads = rolesReads();
    expect(initialReads).toBeGreaterThan(0);
    return { main, rows, search, toolbar, rolesReads, initialReads };
}

test.afterEach(async ({ page, mockApi }) => {
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.every(r => r.method === 'GET' && allowedReads.includes(r.path))).toBe(true);
});

for (const width of [1440, 390]) {
    test(width + ': default role, 20 per page and read-only catalog', async ({ page, mockApi }) => {
        const { main, rows, rolesReads, initialReads } = await open(page, mockApi, width);
        await expect(rows.first().getByText('默认', { exact: true })).toHaveCount(2);
        await expect(rows.first()).toContainText('馆藏目录默认读者');
        await expect(rows.first()).toContainText('全部工具');
        await expect(rows.nth(2).getByText('已停用', { exact: true })).toBeVisible();
        await expect(rows.last().getByText(roleName(19), { exact: true })).toBeVisible();

        const scope = main.locator('.cs-table-scroll');
        const layout = await scope.evaluate(el => {
            const table = el.querySelector('table');
            let scroll = table.parentElement;
            while (scroll !== el && scroll.scrollWidth <= scroll.clientWidth) scroll = scroll.parentElement;
            return { role: table.getAttribute('role'), viewWidth: el.clientWidth, scrollWidth: el.scrollWidth, tableWidth: table.offsetWidth,
                headerWidths: Array.from(table.tHead.rows[0].cells, cell => cell.offsetWidth),
                headerHeight: table.tHead.offsetHeight, rowHeight: table.tBodies[0].rows[0].offsetHeight,
                horizontalOverflow: scroll.scrollWidth - scroll.clientWidth };
        });
        console.log('Catalog table', width, JSON.stringify(layout));
        expect.soft(layout.role).toBe('grid');
        expect.soft(layout.headerWidths.slice(1)).toEqual([260, 180]);
        expect.soft(layout.horizontalOverflow > 0).toBe(width === 390);

        await expect.soft(main.getByText('显示第 1 条-第 20 条，共 23 条', { exact: true })).toBeVisible({ timeout: 1000 });
        await expect(main.getByText('总页数：2', { exact: true })).toBeVisible();
        await expect(main.getByText('每页条数：20', { exact: true })).toBeVisible();
        await main.getByRole('button', { name: 'Page 2', exact: true }).press('Enter');
        await expect(rows).toHaveCount(3);
        await expect(rows.first().getByText(roleName(20), { exact: true })).toBeVisible();
        await expect(rows.last().getByText(roleName(22), { exact: true })).toBeVisible();
        await expect.soft(main.getByText('显示第 21 条-第 23 条，共 23 条', { exact: true })).toBeVisible({ timeout: 1000 });
        await main.getByRole('button', { name: 'Previous', exact: true }).click();
        await expect(rows).toHaveCount(20);
        expect(rolesReads()).toBe(initialReads);
    });

    test(width + ': catalog toolbar, live filtering and search clear', async ({ page, mockApi }) => {
        const { main, rows, search, toolbar, rolesReads, initialReads } = await open(page, mockApi, width);
        const field = toolbar.locator('.semi-input-wrapper, .roles-catalog-search');
        const searchBox = await field.boundingBox(), toolbarBox = await toolbar.boundingBox();
        expect(Math.round(searchBox.width)).toBe(260);
        expect(Math.round(searchBox.height)).toBe(32);
        expect(searchBox.x).toBe(toolbarBox.x);
        expect(searchBox.y).toBe(toolbarBox.y);
        expect(searchBox.x + searchBox.width).toBeLessThanOrEqual(width);
        await expect(toolbar.getByRole('button', { name: /刷新/ })).toHaveCount(0);
        await expect(main.getByRole('button', { name: /刷新/ })).toBeVisible();

        await main.getByRole('button', { name: 'Page 2', exact: true }).click();
        await expect(rows).toHaveCount(3);
        await search.fill('馆藏角色 07');
        await expect(rows).toHaveCount(1);
        await expect(rows.first()).toContainText('借阅馆员只读名录');
        await expect(main.getByText('角色（1）', { exact: true })).toBeVisible();
        await search.fill('只读名录');
        await expect(rows.first()).toContainText(roleName(7));
        await search.fill('  catalog-index ');
        await expect(rows.first()).toContainText(roleName(8));
        await search.fill('没有这种馆藏记录');
        await expect(main.getByText('角色（0）', { exact: true })).toBeVisible();
        await expect(main.getByText(label('common.noData', '暂无数据'), { exact: true })).toBeVisible();
        await expect.soft(main.getByText('每页条数：20', { exact: true })).toHaveCount(0, { timeout: 1000 });
        await expect.soft(main.getByRole('button', { name: 'Next', exact: true })).toHaveCount(0, { timeout: 1000 });

        const clear = toolbar.locator('.semi-input-clearbtn, .roles-catalog-search-clear');
        await clear.click();
        await expect(search).toHaveValue('');
        await expect(rows).toHaveCount(20);
        await expect(rows.first()).toContainText('馆藏目录默认读者');
        await expect(page.locator('body')).toBeFocused();
        expect(rolesReads()).toBe(initialReads);
    });
}
