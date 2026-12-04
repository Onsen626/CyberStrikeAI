import { expect, label, PROJECT, READ_PERMISSIONS, test, visit } from './fixtures.mjs';

test.use({ appPermissions: [...READ_PERMISSIONS, 'asset:write', 'asset:delete'] });

const importName = label('assets.bulkImportTitle', '批量导入资产');
const mergeName = label('assets.mergeDuplicates', '合并重复资产');
const importButton = (drawer, count) => drawer.getByRole('button', {
    name: label('assets.importValidRowsCount', '导入 {{count}} 条有效数据').replace('{{count}}', String(count)), exact: true
});
const importTrigger = main => main.getByRole('button', { name: /批量导入$/ });

test('batch import keeps invalid rows out and retains the input after a failed save', async ({ page, mockApi }) => {
    const main = await visit(page, `asset-library?project_id=${PROJECT.id}`);
    await importTrigger(main).click();
    const drawer = page.getByRole('dialog', { name: importName });
    await expect(drawer).toHaveClass(/cs-fluid-drawer/);
    const editor = drawer.getByRole('textbox');
    const valid = 'inventory.example.test';
    const csv = `target,title\n${valid},示例资料\n,缺少地址的资料`;
    await expect(importButton(drawer, 0)).toBeDisabled();
    await editor.fill('target,title\n,缺少地址的资料');
    await expect(drawer.getByText('缺少目标地址', { exact: true })).toBeVisible();
    await expect(importButton(drawer, 0)).toBeDisabled();
    expect(mockApi.writes()).toEqual([]);

    await editor.fill(csv);
    await expect(drawer.getByText('共 2 行，1 行有效，1 行需修正', { exact: true })).toBeVisible();
    const preview = drawer.getByRole('table', { name: label('assets.dataPreview', '数据预览') });
    await expect(preview.getByRole('row')).toHaveCount(3);
    const path = '/api/assets/import';
    mockApi.fail('POST', path, '模拟导入失败');
    const submit = importButton(drawer, 1);
    await submit.click();
    await expect(drawer.getByText('模拟导入失败', { exact: true })).toBeVisible();
    await expect(editor).toHaveValue(csv);

    let finish;
    mockApi.respond('POST', path, () => new Promise(resolve => { finish = resolve; }));
    await submit.click();
    try {
        await expect(submit).toBeDisabled();
        await expect.poll(() => mockApi.calls('POST', path).length).toBe(2);
        await page.mouse.click(20, 90);
        await expect(drawer).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(drawer).toBeVisible();
    } finally {
        finish?.({ json: { created: 1, updated: 0, skipped: 0 } });
    }
    await expect(drawer).toBeHidden();
    const writes = mockApi.writes();
    expect(writes.map(write => [write.method, write.path])).toEqual([['POST', path], ['POST', path]]);
    expect(writes[0].body).toMatchObject({
        assets: [expect.objectContaining({ domain: valid, title: '示例资料', project_id: PROJECT.id })],
        source: 'manual-import',
        source_query: 'paste'
    });
    expect(writes[0].body.assets).toHaveLength(1);
    expect(writes[1].body).toEqual(writes[0].body);
});

test('JSON file preview keeps its row limit and cancel restores focus without a write', { tag: '@mobile' }, async ({ page, mockApi }) => {
    await page.setViewportSize({ width: 390, height: 650 });
    const main = await visit(page, 'asset-library');
    const trigger = importTrigger(main);
    await trigger.click();
    const drawer = page.getByRole('dialog', { name: importName });
    await drawer.locator('input[type="file"]').setInputFiles({
        name: 'fixture-records.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(Array.from({ length: 11 }, (_, index) => ({
            host: `inventory-${index + 1}.example.test`, title: `示例记录 ${index + 1}`
        }))))
    });
    await expect(drawer.getByText('fixture-records.json', { exact: true })).toBeVisible();
    await expect(drawer.getByText('共 11 行，11 行有效，0 行需修正', { exact: true })).toBeVisible();
    const preview = drawer.getByRole('table', { name: label('assets.dataPreview', '数据预览') });
    await expect(preview.getByRole('row')).toHaveCount(11);
    await expect(preview.getByText('inventory-11.example.test', { exact: true })).toHaveCount(0);
    await expect(importButton(drawer, 11)).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await expect(drawer.getByRole('textbox')).toHaveValue('');
    await expect(importButton(drawer, 0)).toBeDisabled();
    await drawer.getByRole('button', { name: label('common.cancel', '取消'), exact: true }).click();
    expect(mockApi.writes()).toEqual([]);
});

test('merge retains the chosen primary through an error and submits exactly the selected records', async ({ page, mockApi }) => {
    const first = { id: 'fixture-record-first', host: 'https://inventory.example.test/guide' };
    const second = { id: 'fixture-record-second', host: 'https://inventory.example.test/notes' };
    const common = { domain: 'inventory.example.test', project_id: PROJECT.id, project_name: PROJECT.name };
    mockApi.respond('GET', '/api/assets', { json: { assets: [{ ...first, ...common }, { ...second, ...common }], total: 2 } });
    const main = await visit(page, 'asset-library');
    const table = main.getByRole('table', { name: label('nav.assetLibrary', '资产库') });
    const trigger = main.getByRole('button', { name: mergeName, exact: true });
    await table.getByRole('checkbox', { name: first.host, exact: true }).check();
    await expect(trigger).toBeDisabled();
    await table.getByRole('checkbox', { name: second.host, exact: true }).check();
    await trigger.click();
    const drawer = page.getByRole('dialog', { name: mergeName });
    await expect(drawer).toHaveClass(/cs-fluid-drawer/);
    const initial = drawer.getByRole('radio', { name: /inventory\.example\.test\/guide/ });
    const other = drawer.getByRole('radio', { name: /inventory\.example\.test\/notes/ });
    await expect(initial).toBeChecked();
    await drawer.getByRole('button', { name: label('common.cancel', '取消'), exact: true }).click();
    await expect(drawer).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(mockApi.writes()).toEqual([]);

    await trigger.click();
    await other.press('Space');
    await expect(other).toBeChecked();
    const submit = drawer.getByRole('button', { name: label('assets.merge', '合并'), exact: true });
    const path = '/api/assets/merge';
    mockApi.fail('POST', path, '模拟合并失败');
    await submit.click();
    await expect(drawer.getByText('模拟合并失败', { exact: true })).toBeVisible();
    await expect(other).toBeChecked();
    let finish;
    mockApi.respond('POST', path, () => new Promise(resolve => { finish = resolve; }));
    await submit.click();
    try {
        await expect(submit).toBeDisabled();
        await expect.poll(() => mockApi.calls('POST', path).length).toBe(2);
        await page.mouse.click(20, 90);
        await expect(drawer).toBeVisible();
    } finally {
        finish?.({ json: { merged: 2 } });
    }
    await expect(drawer).toBeHidden();
    await expect(trigger).toBeDisabled();
    const writes = mockApi.writes();
    expect(writes.map(write => [write.method, write.path])).toEqual([['POST', path], ['POST', path]]);
    expect(writes[0].body).toEqual({ asset_ids: [first.id, second.id], primary_id: second.id });
    expect(writes[1].body).toEqual(writes[0].body);
});
