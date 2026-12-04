import { expect, test, visit } from './fixtures.mjs';

const record = { id: 'catalog', filename: 'catalog.md', name: '馆藏编目', description: '馆藏记录说明' };
test.use({ appPermissions: ['auth:self', 'agents:read', 'agents:write'] });
for (const [width, colorScheme] of [[1440, 'light'], [390, 'dark']]) {
    test(width + ' ' + colorScheme + ': open the named editor, type plain text and cancel', async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        mockApi.respond('GET', '/api/multi-agent/markdown-agents', { json: { agents: [record] } });
        const main = await visit(page, 'agents-management');
        const edit = main.getByRole('row').filter({ hasText: record.name }).getByRole('button', { name: '编辑 ' + record.name, exact: true });
        await expect(edit).toBeVisible({ timeout: 1500 });
        await edit.press('Enter');
        const dialog = page.getByRole('dialog', { name: '编辑智能体' });
        const name = dialog.getByRole('textbox', { name: /名称/ });
        const description = dialog.getByRole('textbox', { name: '描述', exact: true });
        await expect(name).toHaveValue(record.name);
        await expect(description).toHaveValue(record.description);
        await name.fill('馆藏草稿');
        await name.press('Tab');
        await expect(description).toBeFocused();
        await description.fill('未保存的说明');
        await description.press('Shift+Tab');
        await expect(name).toBeFocused();
        await expect(name).toHaveValue('馆藏草稿');
        await dialog.getByRole('button', { name: '取消', exact: true }).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(edit).toBeFocused();
        await edit.press('Enter');
        await expect(name).toHaveValue(record.name);
        await expect(description).toHaveValue(record.description);
        await page.keyboard.press('Escape');
        await expect(edit).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
    });
}
