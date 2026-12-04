import { expect, label, test, visit } from './fixtures.mjs';

test.afterEach(({ mockApi }) => {
    expect(mockApi.requests.every(request => request.method === 'GET')).toBe(true);
});
for (const [width, colorScheme] of [[1440, 'light'], [390, 'dark']]) {
    test.describe(width + ' ' + colorScheme + ' local preview', () => {
        test.use({ viewport: { width, height: 900 }, colorScheme, appPermissions: ['auth:self', 'asset:read', 'asset:write'] });
        test('choose a local file, preview, report errors and cancel without importing', async ({ page, mockApi }) => {
            mockApi.respond('GET', '/api/assets', { json: { assets: [], total: 0 } });
            const main = await visit(page, 'asset-library');
            const open = main.getByRole('button', { name: label('assets.bulkImport') });
            await open.press('Enter');
            const dialog = page.getByRole('dialog', { name: label('assets.bulkImportTitle') });
            const input = dialog.locator('input[type=file]');
            const file = (name, text) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
            const requestChooser = page.waitForEvent('filechooser');
            await dialog.getByRole('button', { name: label('assets.chooseOrDropFile') }).press('Enter');
            await (await requestChooser).setFiles(file('catalog.csv', 'target,title\nlibrary.example.test,春季馆藏'));
            const preview = dialog.getByRole('table');
            await expect(preview.getByText('library.example.test', { exact: true })).toBeVisible();
            await expect(dialog.getByText('catalog.csv', { exact: true })).toBeVisible();
            await expect(dialog.getByText('共 1 行，1 行有效，0 行需修正')).toBeVisible();
            const reads = mockApi.requests.length;
            await input.dispatchEvent('cancel');
            await expect(preview.getByText('library.example.test', { exact: true })).toBeVisible();
            await input.setInputFiles(file('books.bin', ''));
            await expect(dialog.getByRole('alert')).toContainText('仅支持 .csv / .json / .txt');
            await input.setInputFiles(file('catalog.json', '{'));
            await expect(dialog.getByRole('alert')).toBeVisible();
            await expect(dialog.getByRole('alert')).toContainText('JSON 解析失败');
            await expect(preview).toHaveCount(0);
            await expect(dialog.getByRole('button', { name: /导入 0 条/ })).toBeDisabled();
            expect(mockApi.requests).toHaveLength(reads);
            await dialog.getByRole('button', { name: label('common.cancel'), exact: true }).press('Enter');
            await expect(dialog).toBeHidden();
            await open.press('Enter');
            await expect(dialog.getByRole('textbox')).toHaveValue('');
            await expect(dialog.getByRole('alert')).toHaveCount(0);
            await expect(dialog.getByText('catalog.json', { exact: true })).toHaveCount(0);
            await page.keyboard.press('Escape');
            await expect(dialog).toBeHidden();
        });
    });
    for (const canDelete of [false, true]) test.describe(width + ' ' + colorScheme + ' skills delete=' + canDelete, () => {
        test.use({ viewport: { width, height: 900 }, colorScheme,
            appPermissions: ['auth:self', 'skills:read', ...(canDelete ? ['skills:delete'] : [])] });
        test('statistic actions respect permission and cancel without clearing', async ({ page, mockApi }) => {
            const path = '/api/skills/stats';
            mockApi.respond('GET', path, { json: { stats: [
                { skill_name: '编目', total_calls: 2 }, { skill_name: '校对', total_calls: 0 }
            ] } });
            const main = await visit(page, 'skills-monitor');
            const row = name => main.getByRole('row').filter({ hasText: name });
            const one = row('编目').getByRole('button', { name: /清空/ });
            const all = main.getByRole('button', { name: '清空全部统计' });
            await expect(row('编目')).toBeVisible();
            await expect(row('校对').getByRole('button')).toHaveCount(0);
            for (const trigger of [one, all]) await expect(trigger).toHaveCount(canDelete ? 1 : 0);
            if (!canDelete) return;
            const reads = mockApi.calls('GET', path).length;
            for (const [trigger, title] of [[one, '清空「编目」的统计？'], [all, '清空所有技能调用统计？']]) {
                await trigger.press('Enter');
                const dialog = page.getByRole('dialog');
                await expect(dialog).toContainText(title);
                await dialog.getByRole('button', { name: '取消' }).press('Enter');
                await expect(dialog).toBeHidden();
                await expect(trigger).toBeFocused({ timeout: 1500 });
            }
            expect(mockApi.calls('GET', path)).toHaveLength(reads);
        });
    });
}
