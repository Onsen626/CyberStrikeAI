import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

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

async function open(page, mockApi, width, { colorScheme = 'light', roles = catalogRoles, actions = false } = {}) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme });
    await page.route('**/api/**', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && allowedReads.includes(path)) return route.fallback();
        mockApi.unexpected.push(request.method() + ' ' + path);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/roles', { json: { roles } });
    const main = await visit(page, 'roles-management');
    const table = main.locator('.cs-table-scroll table');
    const rows = table.locator('tbody tr');
    await expect(rows).toHaveCount(20);
    await expect(main.getByRole('heading', { name: label('roles.title', '角色管理') })).toBeVisible();
    await expect(table.getByRole('columnheader')).toHaveText(actions ? ['角色', '工具', '工作流', '操作'] : ['角色', '工具', '工作流']);
    if (!actions) await expect(main.getByRole('button', { name: /新建角色|编辑|删除/ })).toHaveCount(0);

    const search = main.getByPlaceholder('搜索角色名称');
    const toolbar = main.locator('.cs-table-toolbar');
    const rolesReads = () => mockApi.calls('GET', '/api/roles').length;
    const initialReads = rolesReads();
    expect(initialReads).toBeGreaterThan(0);
    return { main, table, rows, search, toolbar, rolesReads, initialReads };
}

const longDescription = '仅供馆员查看地方志与古籍的馆藏目录，纸本资料在阅览室登记后查阅。'.repeat(5);
const displayRoles = catalogRoles.map(role => ({
    ...role,
    ...(role.name === roleName(2) && { description: '' }),
    ...(role.name === roleName(3) && { description: longDescription }),
    ...(role.name === roleName(8) && { workflow_policy: 'off' }),
    ...(role.name === roleName(9) && { workflow_id: '阅览', workflow_policy: 'off' })
}));
const badgeColors = {
    light: {
        blue: { color: 'rgb(0, 61, 143)', fill: 'rgba(0, 100, 250, 0.15)' },
        gray: { color: 'rgb(46, 50, 56)', fill: 'rgba(107, 112, 117, 0.15)' }
    },
    dark: {
        blue: { color: 'rgb(212, 236, 255)', fill: 'rgba(84, 169, 255, 0.15)' },
        gray: { color: 'rgb(230, 232, 234)', fill: 'rgba(136, 141, 146, 0.15)' }
    }
};

async function typeMetrics(node) {
    return node.evaluate(el => {
        const style = getComputedStyle(el), box = el.getBoundingClientRect();
        return {
            width: Math.round(box.width), height: Math.round(box.height), font: style.fontSize, line: style.lineHeight,
            color: style.color, fill: style.backgroundColor, radius: style.borderRadius,
            max: style.maxWidth, clipped: el.scrollWidth > el.clientWidth
        };
    });
}

for (const [width, colorScheme] of [[1440, 'light'], [390, 'dark']]) {
    test(width + ': role badges and read-only descriptions preserve appearance', async ({ page, mockApi }) => {
        const { main, rows, rolesReads, initialReads } = await open(page, mockApi, width, { colorScheme, roles: displayRoles });
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        const row = number => rows.filter({ has: page.getByText(roleName(number), { exact: true }) });
        const badge = (scope, name) => scope.locator('.semi-tag, .roles-catalog-badge').filter({ hasText: new RegExp('^' + name + '$') });
        for (const [item, name, preceding, size, tone, gap] of [
            [rows.first(), '默认', '默认', 40, 'blue', 6],
            [row(2), '已停用', roleName(2), 52, 'gray', 6],
            [row(8), '关闭自动', 'CATALOG-INDEX', 64, 'gray', null],
            [row(9), '关闭自动', '阅览', 64, 'gray', 4]
        ]) {
            const tag = badge(item, name);
            await expect(tag).toBeVisible();
            const metrics = await typeMetrics(tag);
            console.log('Role badge', colorScheme, name, JSON.stringify(metrics));
            expect(metrics).toMatchObject({
                width: size, height: 20, font: '12px', line: '16px', radius: '6px', ...badgeColors[colorScheme][tone]
            });
            const anchor = item.getByText(preceding, { exact: true }).first();
            const boxes = await Promise.all([tag.boundingBox(), anchor.boundingBox()]);
            const [tagBox, anchorBox] = boxes;
            if (gap == null) {
                expect(tagBox.x).toBe(anchorBox.x);
                expect(Math.round(tagBox.y - anchorBox.y - anchorBox.height)).toBe(4);
            } else {
                expect(Math.round(tagBox.x - anchorBox.x - anchorBox.width)).toBe(gap);
                expect(Math.abs((tagBox.y + tagBox.height / 2) - (anchorBox.y + anchorBox.height / 2))).toBeLessThanOrEqual(1);
            }
        }
        await expect(row(7).getByText('关闭自动', { exact: true })).toHaveCount(0);
        const summary = (item, text) => item.locator('.cs-role-name-cell').locator('.semi-typography, .roles-catalog-description')
            .filter({ hasText: new RegExp('^' + text + '$') });
        const short = summary(rows.first(), '馆藏目录默认读者');
        const empty = summary(row(2), '—');
        const long = summary(row(3), longDescription);
        for (const [text, clipped] of [[short, false], [empty, false], [long, true]]) {
            const metrics = await typeMetrics(text);
            console.log('Role description', colorScheme, JSON.stringify(metrics));
            expect(metrics).toMatchObject({
                height: 20, font: '14px', line: '20px', clipped,
                color: colorScheme === 'light' ? 'rgb(115, 127, 147)' : 'rgb(146, 159, 181)'
            });
        }
        await expect(long).toHaveCSS('max-width', '460px');
        await expect(long).toHaveCSS('text-overflow', 'ellipsis');
        await short.hover();
        await page.waitForTimeout(350);
        await expect(page.getByRole('tooltip')).toHaveCount(0);
        await long.hover({ position: { x: 10, y: 10 } });
        const tooltip = page.getByRole('tooltip').filter({ hasText: longDescription });
        await expect(tooltip).toBeVisible();
        await expect(tooltip).toHaveText(longDescription);
        const tooltipId = await tooltip.getAttribute('id');
        expect(tooltipId).toMatch(/\S/);
        await expect(long).toHaveAttribute('aria-describedby', tooltipId);
        await main.getByRole('heading', { name: label('roles.title', '角色管理') }).hover();
        await expect(tooltip).toBeHidden();
        await main.getByPlaceholder('搜索角色名称').focus();
        await page.keyboard.press('Tab');
        await expect(long).toBeFocused();
        await expect(tooltip).toBeVisible();
        await expect(long).toHaveAccessibleDescription(longDescription);
        await page.keyboard.press('Escape');
        await expect(tooltip).toBeHidden();
        await expect(long).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(main.getByRole('button', { name: paginationLabel('page', 1), exact: true })).toBeFocused();
        await expect(tooltip).toBeHidden();
        expect(rolesReads()).toBe(initialReads);
    });
}

test.afterEach(async ({ page, mockApi }) => {
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.every(r => r.method === 'GET' && allowedReads.includes(r.path))).toBe(true);
});

async function tableLayout(scope) {
    return scope.evaluate(el => {
        const table = el.querySelector('table');
        let scroll = table.parentElement;
        while (scroll !== el && !/^(auto|scroll)$/.test(getComputedStyle(scroll).overflowX)) scroll = scroll.parentElement;
        const firstHead = table.tHead.rows[0].cells[0];
        const firstRow = table.tBodies[0].rows[0];
        const style = node => {
            const s = getComputedStyle(node);
            return [s.fontSize, s.fontWeight, s.paddingTop, s.paddingLeft, s.backgroundColor];
        };
        return { role: table.getAttribute('role'), viewWidth: el.clientWidth, tableWidth: table.offsetWidth,
            headerWidths: Array.from(table.tHead.rows[0].cells, cell => cell.offsetWidth),
            headerHeight: table.tHead.offsetHeight, rowHeight: firstRow.offsetHeight,
            horizontalOverflow: scroll.scrollWidth - scroll.clientWidth,
            header: style(firstHead), body: style(firstRow.cells[0]) };
    });
}

test('390: a long role description and its workflow column are reachable in the table scroller', async ({ page, mockApi }) => {
    const { main, table, rows, rolesReads, initialReads } = await open(page, mockApi, 390, { roles: displayRoles });
    const grid = main.getByRole('grid');
    await expect(grid.getByRole('columnheader')).toHaveText(['角色', '工具', '工作流']);
    const cells = rows.filter({ has: page.getByText(roleName(3), { exact: true }) }).getByRole('gridcell');
    await expect(cells).toHaveCount(3);
    await expect(cells.nth(0)).toContainText(longDescription);
    await expect(cells.nth(1)).toHaveText('全部工具');
    await expect(cells.nth(2)).toHaveText('—');

    const scope = main.locator('.cs-table-scroll');
    const layout = await tableLayout(scope);
    console.log('Catalog long layout', JSON.stringify(layout));
    expect(layout.headerWidths).toEqual([530, 260, 180]);
    expect(layout.tableWidth).toBeGreaterThan(layout.viewWidth);
    const scroll = table.locator('xpath=ancestor::*[self::div][contains(concat(" ", normalize-space(@class), " "), " semi-table-body ") or contains(concat(" ", normalize-space(@class), " "), " cs-table-scroll ")][1]');
    const before = await scroll.evaluate(el => ({
        width: el.clientWidth, content: el.scrollWidth, pageWidth: document.documentElement.scrollWidth,
        overflow: getComputedStyle(el).overflowX
    }));
    expect(before.overflow).toMatch(/^(auto|scroll)$/);
    expect(before.content).toBeGreaterThan(before.width);
    expect(before.pageWidth).toBe(390);
    const lastHeader = grid.getByRole('columnheader', { name: '工作流' });
    const box = await scroll.boundingBox();
    expect((await lastHeader.boundingBox()).x).toBeGreaterThan(box.x + box.width);
    await scroll.hover({ position: { x: 100, y: 30 } });
    await page.mouse.wheel(before.content, 0);
    await expect.poll(() => scroll.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    const last = await lastHeader.boundingBox();
    expect(last.x + last.width).toBeLessThanOrEqual(box.x + box.width + 1);
    expect(rolesReads()).toBe(initialReads);
});

test.describe('visible action column with simulated permissions', () => {
    test.use({ appPermissions: ['auth:self', 'roles:read', 'roles:write', 'roles:delete'] });
    test('keeps the default restriction and action order without activating controls', { tag: '@mobile' }, async ({ page, mockApi }) => {
        const { main, rows } = await open(page, mockApi, 390, { actions: true });
        const grid = main.getByRole('grid');
        await expect(grid.getByRole('columnheader')).toHaveText(['角色', '工具', '工作流', '操作']);
        const defaultActions = rows.first().getByRole('gridcell').last();
        await expect(defaultActions.getByRole('button')).toHaveCount(1);
        await expect(defaultActions.getByRole('button', { name: /编辑$/ })).toBeVisible();
        const ordinary = rows.nth(1).getByRole('gridcell');
        await expect(ordinary.nth(0)).toContainText(roleName(1));
        await expect(ordinary.nth(1)).toHaveText('全部工具');
        await expect(ordinary.nth(2)).toHaveText('—');
        const actions = ordinary.nth(3).getByRole('button');
        await expect(actions.nth(0)).toHaveAccessibleName(/编辑$/);
        await expect(actions.nth(1)).toHaveAccessibleName('删除 ' + roleName(1));
        await expect(actions).toHaveCount(2);
        const layout = await tableLayout(main.locator('.cs-table-scroll'));
        console.log('Catalog action layout', JSON.stringify(layout));
        expect(layout.headerWidths).toEqual([182, 260, 180, 150]);
    });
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
        const layout = await tableLayout(scope);
        console.log('Catalog table', width, JSON.stringify(layout));
        expect.soft(layout.role).toBe('grid');
        expect.soft(layout.headerWidths.slice(1)).toEqual([260, 180]);
        expect.soft(layout.headerWidths[0]).toBe(width === 390 ? 182 : layout.viewWidth - 440);
        expect.soft(layout.headerHeight).toBe(38);
        expect.soft(layout.rowHeight).toBe(73);
        expect.soft(layout.header.slice(0, 4)).toEqual(['12px', '600', '8px', '16px']);
        expect.soft(layout.body.slice(0, 4)).toEqual(['13px', '400', '16px', '16px']);
        expect.soft(layout.horizontalOverflow > 0).toBe(width === 390);

        await expect.soft(main.getByText('显示第 1 条-第 20 条，共 23 条', { exact: true })).toBeVisible({ timeout: 1000 });
        await expect(main.getByText('总页数：2', { exact: true })).toBeVisible();
        await expect(main.getByText('每页条数：20', { exact: true })).toBeVisible();
        await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).press('Enter');
        await expect(rows).toHaveCount(3);
        await expect(rows.first().getByText(roleName(20), { exact: true })).toBeVisible();
        await expect(rows.last().getByText(roleName(22), { exact: true })).toBeVisible();
        await expect.soft(main.getByText('显示第 21 条-第 23 条，共 23 条', { exact: true })).toBeVisible({ timeout: 1000 });
        await main.getByRole('button', { name: paginationLabel('previous'), exact: true }).click();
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

        await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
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
        await expect.soft(main.getByRole('button', { name: paginationLabel('next'), exact: true })).toHaveCount(0, { timeout: 1000 });

        const clear = toolbar.locator('.semi-input-clearbtn, .roles-catalog-search-clear');
        await clear.click();
        await expect(search).toHaveValue('');
        await expect(rows).toHaveCount(20);
        await expect(rows.first()).toContainText('馆藏目录默认读者');
        await expect(page.locator('body')).toBeFocused();
        expect(rolesReads()).toBe(initialReads);
    });
}
