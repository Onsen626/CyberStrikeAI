import { test, expect, label, visit } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'project:read', 'project:write'] });

test('opening the list editor preserves the selected book and returns focus after cancelling a draft', async ({ page, mockApi }) => {
    const book = { id: 'library', name: '馆藏目录', description: '第一册', status: 'active' };
    mockApi.respond('GET', '/api/projects', { json: { projects: [book], total: 1 } });
    for (const [suffix, json] of [['', book], ['/stats', {}], ['/facts', []]]) {
        mockApi.respond('GET', '/api/projects/library' + suffix, { json });
    }
    const main = await visit(page, 'projects?id=library&tab=facts');
    const row = main.getByRole('table', { name: label('projects.projectList', '项目列表') }).getByRole('row').filter({ hasText: book.name });
    const edit = row.getByRole('button', { name: label('common.edit', '编辑'), exact: true });
    await edit.press('Enter');
    const dialog = page.getByRole('dialog', { name: label('projects.modalEditTitle', '编辑项目') });
    const description = dialog.getByRole('textbox', { name: label('projects.projectDescription', '项目描述'), exact: true });
    await expect(description).toHaveValue(book.description);
    await description.fill('未保存的书目');
    await expect(dialog.getByText('6/4000', { exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: label('common.cancel', '取消'), exact: true }).click();
    await expect(edit).toBeFocused();
    await edit.press('Enter');
    await expect(description).toHaveValue(book.description);
    await expect(page).toHaveURL(/id=library&tab=facts$/);
    expect(mockApi.writes()).toEqual([]);
});
