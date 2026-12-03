import { expect, label, PROJECT, READ_PERMISSIONS, test, visit } from './fixtures.mjs';

test.use({ appPermissions: [...READ_PERMISSIONS, 'asset:write'] });

const createTitle = label('assets.addAssetTitle', '新增资产');
const createAction = label('assets.addAssetAction', '添加资产');
const projectName = label('assets.project', '所属项目');
const bindTitle = label('assets.bindProjectTitle', '绑定项目');
const bulkTitle = label('assets.bulkEdit', '批量编辑');

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const option = (scope, page, name) => scope.getByRole('option').filter({
    has: page.getByText(name, { exact: true })
});
const record = {
    id: 'fixture-inventory-record',
    host: 'inventory.example.test',
    department: '资料组',
    domain: 'inventory.example.test'
};
const seedRecord = mockApi => mockApi.respond('GET', '/api/assets', { json: { assets: [record], total: 1 } });
const selectRecord = main => main.getByRole('table', { name: label('nav.assetLibrary', '资产库') })
    .getByRole('checkbox', { name: record.host, exact: true }).check();

test('new asset drawer validates blank input and retries the same record selection', async ({ page, mockApi }) => {
    const main = await visit(page, 'asset-library');
    const trigger = main.getByRole('button', { name: /新增资产$/ });
    await trigger.click();
    const drawer = page.getByRole('dialog', { name: createTitle, exact: true });
    await expect(drawer).toHaveClass(/cs-fluid-drawer/);
    const save = button(drawer, createAction);
    await save.click();
    await expect(drawer.getByText(label('assets.targetRequired', '请输入资产地址'), { exact: true }).first()).toBeVisible();
    expect(mockApi.writes()).toEqual([]);

    const address = drawer.getByRole('textbox', { name: /资产地址/ });
    await address.fill('catalog.example.test');
    const project = drawer.getByRole('combobox', { name: projectName, exact: true });
    await project.click();
    await option(drawer, page, PROJECT.name).click();
    await expect(project).toContainText(PROJECT.name);
    const path = '/api/assets/import';
    mockApi.fail('POST', path, '模拟资产保存失败');
    await save.click();
    await expect(drawer.getByText('模拟资产保存失败', { exact: true })).toBeVisible();
    await expect(address).toHaveValue('catalog.example.test');
    await expect(project).toContainText(PROJECT.name);

    let finish;
    mockApi.respond('POST', path, () => new Promise(resolve => { finish = resolve; }));
    await save.click();
    try {
        await expect(save).toBeDisabled();
        await expect.poll(() => mockApi.calls('POST', path).length).toBe(2);
        await page.mouse.click(20, 90);
        await expect(drawer).toBeVisible();
    } finally {
        finish?.({ json: { created: 1, updated: 0, skipped: 0 } });
    }
    await expect(drawer).toBeHidden();
    await expect(trigger).toBeFocused();
    const requests = mockApi.writes();
    expect(requests.map(request => [request.method, request.path])).toEqual([['POST', path], ['POST', path]]);
    expect(requests[0].body).toMatchObject({
        source: 'manual', assets: [expect.objectContaining({ domain: 'catalog.example.test', project_id: PROJECT.id })]
    });
    expect(requests[0].body.assets).toHaveLength(1);
    expect(requests[1].body).toEqual(requests[0].body);
});

test('new asset from a project leaves its project fixed', async ({ page, mockApi }) => {
    const main = await visit(page, `projects?id=${PROJECT.id}`);
    const trigger = button(main, label('assets.addAsset', '新增资产'));
    await trigger.click();
    const drawer = page.getByRole('dialog', { name: createTitle, exact: true });
    await expect(drawer).toHaveClass(/cs-fluid-drawer/);
    const project = drawer.getByRole('combobox', { name: projectName, exact: true });
    await expect(project).toHaveAttribute('aria-disabled', 'true');
    await expect(project).toContainText(PROJECT.name);
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});

test('asset project binding validates selection and preserves the unbind switch', async ({ page, mockApi }) => {
    seedRecord(mockApi);
    const main = await visit(page, 'asset-library');
    const trigger = button(main, label('assets.bindProject', '绑定项目'));
    await expect(trigger).toBeDisabled();
    await selectRecord(main);
    await trigger.click();
    const drawer = page.getByRole('dialog', { name: bindTitle, exact: true });
    await expect(drawer).toHaveClass(/cs-fluid-drawer/);
    const project = drawer.getByRole('combobox');
    const confirm = button(drawer, label('assets.confirmBinding', '确认绑定'));
    await confirm.click();
    await expect(drawer.getByText(label('assets.selectProjectRequired', '请选择要绑定的项目'), { exact: true })).toBeVisible();
    expect(mockApi.writes()).toEqual([]);

    await project.click();
    await option(drawer, page, PROJECT.name).click();
    const unbind = drawer.getByRole('switch');
    await unbind.press('Space');
    await expect(unbind).toHaveAttribute('aria-checked', 'true');
    await expect(project).toHaveAttribute('aria-disabled', 'true');
    await unbind.press('Space');
    await expect(unbind).toHaveAttribute('aria-checked', 'false');
    await expect(project).toContainText(PROJECT.name);

    const path = '/api/assets/project-binding';
    mockApi.fail('PUT', path, '模拟归属保存失败');
    await confirm.click();
    await expect(drawer.getByText('模拟归属保存失败', { exact: true })).toBeVisible();
    await expect(project).toContainText(PROJECT.name);
    mockApi.respond('PUT', path, { json: { updated: 1 } });
    await confirm.click();
    await expect(drawer).toBeHidden();
    await expect(trigger).toBeDisabled();

    await selectRecord(main);
    await trigger.click();
    await unbind.press('Space');
    await button(drawer, label('assets.unbindProject', '解除绑定')).click();
    await expect(drawer).toBeHidden();
    expect(mockApi.writes().map(({ method, path: writePath, body }) => [method, writePath, body])).toEqual([
        ['PUT', path, { asset_ids: [record.id], project_id: PROJECT.id }],
        ['PUT', path, { asset_ids: [record.id], project_id: PROJECT.id }],
        ['PUT', path, { asset_ids: [record.id], project_id: '' }]
    ]);
});

test('asset batch edit validates empty input and sends only changed metadata', async ({ page, mockApi }) => {
    seedRecord(mockApi);
    const main = await visit(page, 'asset-library');
    await selectRecord(main);
    const trigger = button(main, bulkTitle);
    await trigger.click();
    const drawer = page.getByRole('dialog', { name: bulkTitle, exact: true });
    await expect(drawer).toHaveClass(/cs-fluid-drawer/);
    const save = button(drawer, label('common.ok', '确定'));
    await save.click();
    await expect(drawer.getByText('请至少填写一项需要修改的内容', { exact: true })).toBeVisible();
    expect(mockApi.writes()).toEqual([]);

    const environment = drawer.getByRole('combobox').filter({ hasText: label('assets.environment', '环境') });
    await environment.click();
    await option(drawer, page, '开发').click();
    await expect(drawer.getByRole('combobox').filter({ hasText: '开发' })).toBeVisible();
    const department = drawer.getByPlaceholder(label('assets.department', '部门'), { exact: true });
    await department.fill('  资料整理组  ');
    const path = '/api/assets/bulk';
    mockApi.fail('PUT', path, '模拟批量保存失败');
    await save.click();
    await expect(drawer.getByText('模拟批量保存失败', { exact: true })).toBeVisible();
    await expect(department).toHaveValue('  资料整理组  ');
    await expect(drawer.getByRole('combobox').filter({ hasText: '开发' })).toBeVisible();

    mockApi.respond('PUT', path, { json: { updated: 1 } });
    await save.click();
    await expect(drawer).toBeHidden();
    const writes = mockApi.writes();
    expect(writes.map(({ method, path: writePath }) => [method, writePath])).toEqual([['PUT', path], ['PUT', path]]);
    expect(writes[0].body).toEqual({
        asset_ids: [record.id], environment: 'development', department: '资料整理组'
    });
    expect(writes[1].body).toEqual(writes[0].body);

    await selectRecord(main);
    await trigger.click();
    await expect(department).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(mockApi.writes()).toHaveLength(2);
});
