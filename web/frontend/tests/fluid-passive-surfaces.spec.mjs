import { expect, label, READ_PERMISSIONS, test, visit } from './fixtures.mjs';

test.use({ appPermissions: READ_PERMISSIONS });

test('API document search and empty state do not send endpoint requests', async ({ page, mockApi }) => {
    const main = await visit(page, 'api-docs');
    const search = main.getByPlaceholder('搜索路径或说明');
    const item = main.getByRole('button', { name: /\/api\/auth\/validate/ });
    await expect(main.locator('.api-docs-sidebar')).toHaveAttribute('data-slot', 'card');
    await expect(item).toBeVisible();
    await expect(main.getByText('验证示例会话', { exact: true })).toBeVisible();
    await expect(main.locator('.api-docs-detail > [data-slot="card"]')).toHaveCount(1);
    const authReads = mockApi.calls('GET', '/api/auth/validate').length;
    await search.fill('无此示例记录');
    await expect(main.getByText('没有匹配的接口', { exact: true })).toBeVisible();
    await expect(main.getByText('选择左侧接口查看详情', { exact: true })).toBeVisible();
    await expect(main.locator('.api-docs-detail > [data-slot="card"]')).toHaveCount(1);
    await search.clear();
    await expect(item).toBeVisible();
    await item.press('Enter');
    await expect(main.getByText('验证示例会话', { exact: true })).toBeVisible();
    expect(mockApi.calls('GET', '/api/auth/validate')).toHaveLength(authReads);
    expect(mockApi.writes()).toEqual([]);
});

test('recent asset row button opens the same stored record', async ({ page, mockApi }) => {
    const asset = { id: 'fixture-passive-record', host: 'inventory.example.test', title: '示例资料标题' };
    mockApi.respond('GET', '/api/assets', { json: { assets: [asset], total: 1 } });
    mockApi.respond('GET', '/api/assets/fixture-passive-record/facts', { json: { facts: [] } });
    const main = await visit(page, 'asset-overview');
    const table = main.getByRole('table', { name: label('assets.recentAssets', '最近资产'), exact: true });
    const button = table.getByRole('button', { name: label('common.view', '查看'), exact: true });
    await expect(button).toHaveClass(/cs-fluid-control/);
    await button.press('Enter');
    await expect(page).toHaveURL(/asset-library\?id=fixture-passive-record&scope=unassigned$/);
    const details = page.getByRole('dialog', { name: label('assets.detailTitle', '资产详情') });
    await expect(details.getByText(asset.title, { exact: true })).toBeVisible();
    expect(mockApi.writes()).toEqual([]);
});
