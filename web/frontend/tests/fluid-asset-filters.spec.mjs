import { test, expect, visit, READ_PERMISSIONS, label, paginationLabel } from './fixtures.mjs';

test.use({ appPermissions: READ_PERMISSIONS });

test('asset filters: text, port, advanced count, collapse and reset preserve scope', async ({ page, mockApi }) => {
    mockApi.respond('GET', '/api/assets', (_, url) => {
        const host = url.searchParams.get('q') === 'sample' ? 'filtered.example.test' : 'inventory.example.test';
        return { json: { assets: [{ id: 'row', host }], total: 1 } };
    });
    const main = await visit(page, 'asset-library?project_id=fixture-project');
    const bar = main.locator('.asset-library-filters');
    const query = () => new URLSearchParams(mockApi.calls('GET', '/api/assets').at(-1)?.query);
    await expect(main.getByText('inventory.example.test', {exact:true})).toBeVisible();
    await bar.getByPlaceholder(label('assets.searchPlaceholder')).fill('sample');
    await expect(main.getByText('filtered.example.test', {exact:true})).toBeVisible();
    const advanced = bar.getByRole('button', { name: /高级筛选/ });
    await advanced.click();
    const grid = bar.locator('.asset-library-filter-grid');
    await expect.poll(async () => (await grid.boundingBox()).width / (await bar.boundingBox()).width).toBeGreaterThan(0.9);
    const port = bar.getByPlaceholder(label('assets.port', '端口'), { exact: true });
    await port.fill('4xx43');
    await expect(port).toHaveValue('443');
    await expect.poll(() => query().get('port')).toBe('443');
    await expect(advanced).toContainText('（1）');
    await advanced.click();
    await expect(port).toBeHidden();
    await advanced.click();
    await expect(port).toHaveValue('443');
    await bar.getByRole('button', { name: label('assets.resetFilters', '重置'), exact:true }).click();
    await expect(port).toHaveValue('');
    await expect(main.getByText('inventory.example.test', {exact:true})).toBeVisible();
    expect(query().get('port')).toBeFalsy();
    expect(query().get('project_id')).toBe('fixture-project');
    expect(mockApi.writes()).toEqual([]);
});

test('asset filters: custom protocol, individual clears, advanced choices and keyboard search', async ({ page, mockApi }) => {
    const main = await visit(page, 'asset-library');
    const bar = main.locator('.asset-library-filters');
    const query = () => new URLSearchParams(mockApi.calls('GET', '/api/assets').at(-1)?.query);
    const protocol = bar.getByRole('combobox', { name: '类型 / 协议' });
    await protocol.fill('example-protocol');
    const custom = page.getByRole('option', { name: 'example-protocol' });
    expect(await custom.evaluate(el => el.closest('.asset-filter-portal')?.parentElement === document.body)).toBe(true);
    await custom.click();
    await expect.poll(() => query().get('protocol')).toBe('example-protocol');
    await expect(protocol).toHaveValue('example-protocol');
    await protocol.locator('..').getByRole('button', { name: label('assets.clearSelection') + '：类型 / 协议' }).click();
    await expect.poll(() => query().get('protocol')).toBeFalsy();
    await protocol.press('Escape');
    await protocol.fill('http');
    await page.getByRole('option', { name: 'https', exact:true }).click();
    await expect.poll(() => query().get('protocol')).toBe('https');
    const advanced = bar.getByRole('button', { name: /高级筛选/ });
    await advanced.click();
    const choice = async (field, option) => {
        await bar.getByRole('combobox', { name: label(field), exact:true }).click();
        await page.getByRole('option', { name: option, exact:true }).click();
        await expect(page.getByRole('listbox')).toBeHidden();
    };
    await choice('assets.allEnvironments', '测试');
    await expect.poll(() => query().get('environment')).toBe('testing');
    await choice('assets.sort', '目标名称');
    await expect.poll(() => query().get('sort_by')).toBe('host');
    expect(query().get('sort_order')).toBe('asc');
    await expect(advanced).toContainText('（1）');
    await bar.getByRole('button', { name: label('assets.clearSelection') + '：' + label('assets.allEnvironments') }).click();
    await expect.poll(() => query().get('environment')).toBeFalsy();
    await expect(advanced).not.toContainText('（');
    const source = bar.getByPlaceholder(label('assets.source'), { exact:true });
    await source.fill('catalog');
    await bar.getByRole('button', { name: label('common.clearSearch') + '：' + label('assets.source') }).click();
    await expect(source).toBeFocused();
    await expect(source).toHaveValue('');
    const scope = bar.getByRole('combobox', { name: label('assets.scopeLabel') });
    await scope.fill('示例');
    await expect(page.getByRole('option')).toHaveCount(1);
    await scope.press('Enter');
    await expect(page).toHaveURL(/project_id=fixture-project/);
    expect(mockApi.writes()).toEqual([]);
});

test('asset filters: narrow viewport contains visible fields and popup', async ({ page, mockApi }) => {
    await page.setViewportSize({width:390,height:844});
    const main = await visit(page, 'asset-library');
    const bar = main.locator('.asset-library-filters');
    const outside = () => bar.locator('button:visible, input:visible').evaluateAll(items => items.filter(item => {
        const rect = item.getBoundingClientRect(); return rect.left < -1 || rect.right > innerWidth + 1;
    }).map(item => item.outerHTML.slice(0, 140)));
    await bar.getByRole('button', {name:/高级筛选/}).click();
    expect(await outside()).toEqual([]);
    await bar.getByRole('combobox', {name:label('assets.allStatuses')}).click();
    const menu = page.locator('.asset-filter-menu');
    await expect(menu).toBeVisible();
    await expect(menu).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect.poll(async () => {const b=await menu.boundingBox();return b && b.x >= -1 && b.x+b.width <=391;}).toBe(true);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    expect(mockApi.writes()).toEqual([]);
});

test.describe('asset filter changes with an existing selection', () => {
    test.use({appPermissions:[...READ_PERMISSIONS, 'asset:write'], colorScheme:'dark'});
    test('asset filters: changing a condition from page two returns to page one and clears selection', async ({page, mockApi}) => {
        mockApi.respond('GET', '/api/assets', (_, url) => {
            const second = url.searchParams.get('page') === '2';
            return {json:{assets:[{id:second?'two':'one', host:second?'second.example.test':'first.example.test'}],total:21}};
        });
        const main = await visit(page, 'asset-library');
        const table = main.getByRole('table', {name:label('nav.assetLibrary')});
        await main.getByRole('button', {name:paginationLabel('page', 2),exact:true}).click();
        await expect(table.getByText('second.example.test')).toBeVisible();
        await table.getByRole('checkbox', {name:label('common.selectAllOnPage')}).check();
        await main.getByPlaceholder(label('assets.tagsLabel'),{exact:true}).fill('records');
        const latest = () => new URLSearchParams(mockApi.calls('GET','/api/assets').at(-1)?.query);
        await expect.poll(() => [latest().get('tag'), latest().get('page')]).toEqual(['records','1']);
        await expect(table.getByText('first.example.test')).toBeVisible();
        await expect(table.getByRole('checkbox', {name:label('common.selectAllOnPage')})).not.toBeChecked();
        const bar = main.locator('.asset-library-filters');
        await bar.getByRole('button',{name:/高级筛选/}).click();
        await bar.getByRole('combobox',{name:label('assets.allStatuses')}).click();
        await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
        await expect(page.locator('.asset-filter-menu')).toHaveCSS('background-color','rgb(32, 40, 55)');
        expect(mockApi.writes()).toEqual([]);
    });
});
