import { desktopCi } from './ci-scope.mjs';
import { expect, label, PROJECT, READ_PERMISSIONS, test, visit } from './fixtures.mjs';

test.use({ appPermissions: READ_PERMISSIONS });

const dialogFor = (page, title) => page.getByRole('dialog').filter({
    has: page.getByRole('heading').filter({ hasText: title })
});
const closeIcon = drawer => drawer.locator('.cs-fluid-drawer-header').getByRole('button', {
    name: label('common.close', '关闭'), exact: true
});
const backdrop = page => page.locator('.cs-fluid-drawer-backdrop');

test('file preview retains plain text, image and binary display and its close behavior', async ({ page, mockApi }) => {
    const files = [
        { name: 'notes.txt', relativePath: 'demo/notes.txt', size: 30 },
        { name: 'sample.png', relativePath: 'demo/sample.png', size: 68 },
        { name: 'archive.zip', relativePath: 'demo/archive.zip', size: 99 }
    ];
    const plain = '<strong>普通文档内容</strong>';
    mockApi.respond('GET', '/api/chat-uploads', { json: { files, folders: [], total: files.length } });
    mockApi.respond('GET', '/api/chat-uploads/content', { json: { content: plain } });
    mockApi.respond('GET', '/api/chat-uploads/download', {
        contentType: 'image/png',
        body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXT8AAAAASUVORK5CYII=', 'base64')
    });
    const main = await visit(page, 'chat-files');
    const trigger = name => main.getByRole('button', { name, exact: true });
    await trigger(files[0].name).click();
    const notes = dialogFor(page, files[0].name);
    await expect(notes).toHaveClass(/cs-fluid-drawer/);
    await expect(notes.getByText(plain, { exact: true })).toBeVisible();
    await expect(notes.getByRole('button', { name: label('chatFilesPage.download', '下载'), exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(notes).toBeVisible();
    await backdrop(page).click({ position: { x: 20, y: 90 } });
    await expect(notes).toBeHidden();
    await expect(trigger(files[0].name)).toBeFocused();

    if (!desktopCi) await page.setViewportSize({ width: 390, height: 844 });
    await trigger(files[1].name).click();
    const picture = dialogFor(page, files[1].name);
    const image = picture.getByRole('img', { name: files[1].name });
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBe(1);
    if (!desktopCi) expect((await picture.boundingBox()).width).toBeLessThanOrEqual(390);
    await closeIcon(picture).click();
    await expect(picture).toBeHidden();

    await trigger(files[2].name).click();
    const archive = dialogFor(page, files[2].name);
    await expect(archive.getByText(label('chatFilesPage.editBinaryHint'), { exact: true })).toBeVisible();
    await closeIcon(archive).click();
    await expect(archive).toBeHidden();
    expect(mockApi.calls('GET', '/api/chat-uploads/content').map(call => new URLSearchParams(call.query).get('path'))).toEqual(['demo/notes.txt']);
    expect(mockApi.calls('GET', '/api/chat-uploads/download').map(call => new URLSearchParams(call.query).get('path'))).toEqual(['demo/sample.png']);
    expect(mockApi.writes()).toEqual([]);
});

test('asset preview shows stored metadata and closes without changing the record', async ({ page, mockApi }) => {
    const row = {
        id: 'preview-record', host: 'inventory.example.test', title: '普通资料标题',
        project_id: PROJECT.id, project_name: PROJECT.name
    };
    mockApi.respond('GET', '/api/assets', { json: { assets: [row], total: 1 } });
    mockApi.respond('GET', '/api/assets/preview-record/facts', { json: { facts: [] } });
    const main = await visit(page, 'asset-library');
    const trigger = main.getByRole('table').getByRole('button', { name: label('common.view', '查看'), exact: true });
    await trigger.click();
    const drawer = dialogFor(page, label('assets.detailTitle', '资产详情'));
    await expect(drawer).toHaveClass(/cs-fluid-drawer/);
    await expect(drawer.getByText(row.title, { exact: true })).toBeVisible();
    await expect(drawer.getByRole('button', { name: label('common.edit', '编辑'), exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(drawer).toBeVisible();
    await drawer.locator('.cs-fluid-drawer-footer').getByRole('button', {
        name: label('common.close', '关闭'), exact: true
    }).click();
    await expect(drawer).toBeHidden();
    await expect(page).toHaveURL(/#\/asset-library$/);
    await expect(trigger).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});

test.describe('existing finding record edit permission', () => {
    test.use({ appPermissions: [...READ_PERMISSIONS, 'vulnerability:write'] });

    test('record editor keeps dropdown choices and unsaved title after a failed save', async ({ page, mockApi }) => {
        const note = { id: 'fixture-review-note', title: '示例记录', severity: 'low', description: '普通记录说明' };
        const path = '/api/vulnerabilities/fixture-review-note';
        mockApi.respond('GET', '/api/vulnerabilities', { json: { vulnerabilities: [note], total: 1, page: 1 } });
        mockApi.respond('GET', path, { json: note });
        mockApi.fail('PUT', path, '模拟保存失败');
        const main = await visit(page, 'vulnerabilities');
        const edit = main.getByRole('table').getByRole('button', { name: label('common.edit', '编辑'), exact: true });
        await edit.click();
        const drawer = dialogFor(page, label('vulnerability.editVuln', '编辑漏洞'));
        await expect(drawer).toHaveClass(/cs-fluid-drawer/);
        const title = drawer.getByRole('textbox', { name: /^标题/ });
        await expect(title).toHaveValue(note.title);
        await title.fill('修改后的示例记录');
        const severity = drawer.getByRole('combobox', { name: label('vulnerabilityModal.severity', '严重程度') });
        await severity.click();
        const medium = label('dashboard.severityMedium', '中危');
        await drawer.getByRole('option').filter({ has: page.getByText(medium, { exact: true }) }).click();
        await expect(severity).toHaveText(medium);
        const save = drawer.getByRole('button', { name: label('common.save', '保存'), exact: true });
        await save.click();
        await expect(page.getByText('模拟保存失败', { exact: true })).toBeVisible();
        await expect(title).toHaveValue('修改后的示例记录');
        await expect(severity).toHaveText(medium);

        let finish;
        mockApi.respond('PUT', path, () => new Promise(resolve => { finish = resolve; }));
        await save.click();
        try {
            await expect(save).toBeDisabled();
            await expect.poll(() => mockApi.calls('PUT', path).length).toBe(2);
            await page.mouse.click(20, 90);
            await expect(drawer).toBeVisible();
        } finally {
            finish?.({ json: { ...note, title: '修改后的示例记录', severity: 'medium' } });
        }
        await expect(drawer).toBeHidden();
        await edit.click();
        await expect(title).toHaveValue(note.title);
        await page.keyboard.press('Escape');
        await expect(drawer).toBeHidden();
        await expect(edit).toBeFocused();
        expect(mockApi.writes().map(({ method, path, body }) => [method, path, body.title, body.severity])).toEqual([
            ['PUT', path, '修改后的示例记录', 'medium'], ['PUT', path, '修改后的示例记录', 'medium']
        ]);
    });
});
