import { desktopCi } from './ci-scope.mjs';
import { expect, label, PROJECT, READ_PERMISSIONS, test, visit } from './fixtures.mjs';

test.use({ appPermissions: READ_PERMISSIONS });

const headerSelection = table => table.getByRole('checkbox', {
    name: label('common.selectAllOnPage', '全选本页'), exact: true
});

async function checkNarrowScroll(page, table, lastCell, minimumWidth) {
    const scroll = table.locator('xpath=ancestor::*[contains(concat(" ", normalize-space(@class), " "), " cs-table-scroll ")]');
    const box = await table.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(minimumWidth);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
    await expect.poll(() => scroll.evaluate(element => {
        element.scrollLeft = element.scrollWidth;
        return element.scrollLeft;
    })).toBeGreaterThan(0);
    const [cellBox, scrollBox, tableBox] = await Promise.all([lastCell.boundingBox(), scroll.boundingBox(), table.boundingBox()]);
    expect(tableBox.x).toBeLessThan(scrollBox.x);
    expect(cellBox.x + cellBox.width).toBeLessThanOrEqual(scrollBox.x + scrollBox.width + 1);
}

test.describe('asset records with existing edit permission', () => {
    test.use({ appPermissions: [...READ_PERMISSIONS, 'asset:write', 'asset:delete'] });

    test('asset header selects loaded records, keeps project restrictions and resets on paging', async ({ page, mockApi }) => {
        const other = { id: 'other-project', name: '另一个项目' };
        const firstPage = [
            { id: 'asset-a', host: 'asset-a.example.test', project_id: PROJECT.id, project_name: PROJECT.name },
            { id: 'asset-b', host: 'asset-b.example.test', project_id: other.id, project_name: other.name }
        ];
        const nextPage = [{ id: 'asset-c', host: 'asset-c.example.test', project_id: PROJECT.id, project_name: PROJECT.name }];
        mockApi.respond('GET', '/api/projects', { json: { projects: [PROJECT, other], total: 2 } });
        mockApi.respond('GET', '/api/assets', (_, url) => ({
            json: { assets: url.searchParams.get('page') === '2' ? nextPage : firstPage, total: 21 }
        }));
        const main = await visit(page, 'asset-library');
        const table = main.getByRole('table', { name: label('nav.assetLibrary', '资产库'), exact: true });
        const header = headerSelection(table);
        await expect(table.getByText(firstPage[0].host, { exact: true })).toBeVisible();
        const count = value => main.getByText(label('assets.selectedCount', '已选择 {{count}} 项').replace('{{count}}', String(value)), { exact: true });
        const mixed = main.getByText(label('assets.mixedProjectSelection'), { exact: true });
        await header.check();
        await expect(count(2)).toBeVisible();
        await expect(mixed).toBeVisible();
        await expect(main.getByRole('button', { name: label('assets.batchDelete'), exact: true })).toBeDisabled();
        await header.uncheck();
        await expect(count(0)).toBeVisible();
        await expect(mixed).toBeHidden();
        await header.check();
        await main.getByRole('button', { name: 'Page 2', exact: true }).click();
        await expect(table.getByText(nextPage[0].host, { exact: true })).toBeVisible();
        await expect(count(0)).toBeVisible();
        await expect(header).not.toBeChecked();
        if (!desktopCi) {
            await page.setViewportSize({ width: 390, height: 844 });
            await checkNarrowScroll(page, table, table.getByRole('columnheader', { name: label('common.actions', '操作'), exact: true }), 1248);
        }
        expect(mockApi.calls('GET', '/api/assets/selection')).toEqual([]);
        expect(mockApi.writes()).toEqual([]);
    });
});

test.describe('finding records with existing delete permission', () => {
    test.use({ appPermissions: [...READ_PERMISSIONS, 'vulnerability:delete'] });

    test('finding header toggles this page and the last column remains reachable on narrow screens', async ({ page, mockApi }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        const first = { id: 'finding-a', title: '示例记录甲', severity: 'low', status: 'open' };
        const second = { ...first, id: 'finding-b', title: '示例记录乙' };
        mockApi.respond('GET', '/api/vulnerabilities', { json: { vulnerabilities: [first, second], total: 21, page: 1, limit: 20 } });
        const main = await visit(page, 'vulnerabilities');
        const table = main.getByRole('table', { name: label('vulnerabilityPage.listTitle', '漏洞记录'), exact: true });
        const header = headerSelection(table);
        const row = table.getByRole('checkbox', { name: first.title, exact: true });
        await expect(table.getByText(second.title, { exact: true })).toBeVisible();
        const listURL = page.url();
        await row.check();
        await expect(page).toHaveURL(listURL);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(header).toBeChecked({ indeterminate: true });
        await header.check();
        await expect(table.getByRole('checkbox', { name: second.title, exact: true })).toBeChecked();
        await expect(main.getByText(label('vulnerabilityPage.selectedCount', '已选 {{count}} 项').replace('{{count}}', '2'), { exact: true })).toBeVisible();
        await header.uncheck();
        await expect(row).not.toBeChecked();
        await expect(table.getByRole('checkbox', { name: second.title, exact: true })).not.toBeChecked();
        await checkNarrowScroll(page, table, table.getByRole('columnheader', { name: label('vulnerabilityPage.tableActions', '操作'), exact: true }), 1200);
        expect(mockApi.writes()).toEqual([]);
    });
});

test('finding readers do not get selection controls', async ({ page, mockApi }) => {
    const main = await visit(page, 'vulnerabilities');
    const table = main.getByRole('table', { name: label('vulnerabilityPage.listTitle', '漏洞记录'), exact: true });
    await expect(table).toBeVisible();
    await expect(table.getByRole('checkbox')).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
});

test('asset readers can select records locally without edit or delete controls', async ({ page, mockApi }) => {
    const assets = ['notes', 'index'].map(id => ({ id, host: id + '.example.test' }));
    mockApi.respond('GET', '/api/assets', { json: { assets, total: 2 } });
    const main = await visit(page, 'asset-library');
    const table = main.getByRole('table', { name: label('nav.assetLibrary', '资产库') });
    const header = headerSelection(table);
    await table.getByRole('checkbox', { name: assets[0].host }).press('Space');
    await expect(header).toHaveAttribute('aria-checked', 'mixed');
    await header.press('Space');
    await expect(table.getByRole('checkbox', { name: assets[1].host })).toBeChecked();
    for (const action of [label('common.edit', '编辑'), label('common.delete', '删除')]) {
        await expect(table.getByRole('button', { name: action, exact: true })).toHaveCount(0);
    }
    expect(mockApi.writes()).toEqual([]);
});
