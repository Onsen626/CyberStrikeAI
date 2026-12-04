import { test, expect, visit, label } from './fixtures.mjs';

const collection = '/api/chat-uploads';
async function openPage(page, mockApi) {
    mockApi.respond('GET', collection, { json: { files: [], folders: ['图书书目'], total: 0 } });
    return visit(page, 'chat-files');
}

test.afterEach(async ({ mockApi }) => {
    expect(mockApi.requests.every(r => r.method === 'GET' &&
        ['/api/auth/validate', '/api/notifications/summary', collection].includes(r.path))).toBe(true);
});

test.describe('folder draft', () => {
    test.use({ appPermissions: ['files:read', 'files:write'] });
    for (const width of [1440, 390]) {
        test('invalid names and cancellation at ' + width + 'px', async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 900 });
            const main = await openPage(page, mockApi);
            const trigger = main.getByRole('button', { name: /新建文件夹$/ });
            const outer = await trigger.boundingBox();
            await trigger.press('Enter');
            const dialog = page.getByRole('dialog', { name: '新建文件夹' });
            const field = dialog.getByPlaceholder(label('chatFilesPage.newFolderNamePlaceholder'));
            await expect(dialog).toBeFocused();
            await expect(field).toHaveValue('');
            const box = await field.boundingBox();
            expect([outer.width, outer.height]).toEqual([118, 32]);
            // The native input was inset 1px inside its full-width 32px shell.
            expect([box.width, box.height]).toEqual([width === 1440 ? 372 : 342, 32]);
            await expect(field).toHaveAttribute('data-slot', 'input');
            await dialog.getByRole('button', { name: '关闭', exact: true }).focus();
            await page.keyboard.press('Tab');
            await expect(field).toBeFocused();
            for (const invalid of ['', '   ', '.', ' .. ', '地方志/书目', '目录\\书目']) {
                await field.fill(invalid);
                await dialog.getByRole('button', { name: '确定', exact: true }).click();
                const warning = page.getByRole('alert').filter({ hasText: label('chatFilesPage.mkdirInvalidName') });
                await expect(warning).toBeVisible();
                await warning.getByRole('button', { name: '关闭' }).click();
                await expect(warning).toBeHidden();
                await expect(field).toHaveValue(invalid);
            }
            await field.fill('春季书目草稿');
            await dialog.getByRole('button', { name: '取消', exact: true }).press('Enter');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
            await trigger.press('Enter');
            await expect(field).toHaveValue('');
            await page.keyboard.press('Escape');
            await expect(trigger).toBeFocused();
            await expect(trigger).toHaveClass(/cs-fluid-control/, { timeout: 500 });
        });
    }
});

test.describe('read only', () => {
    test.use({ appPermissions: ['files:read'] });
    test('folder entry remains disabled and is skipped by Tab', async ({ page, mockApi }) => {
        const main = await openPage(page, mockApi);
        const trigger = main.getByRole('button', { name: /新建文件夹$/ });
        await expect(trigger).toBeDisabled();
        await main.getByRole('button', { name: /导出当前结果$/ }).focus();
        await page.keyboard.press('Tab');
        await expect(main.getByRole('button', { name: /刷新$/ }).first()).toBeFocused();
        await expect(page.getByRole('dialog')).toHaveCount(0);
    });
});
