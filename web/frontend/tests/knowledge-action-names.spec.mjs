import { includeLocale } from './ci-scope.mjs';
import { expect, test, visit } from './fixtures.mjs';

test.use({ appPermissions: ['knowledge:read', 'knowledge:write'] });

test('knowledge record icon buttons expose the action in each selected language', async ({ page, mockApi }) => {
    const record = { id: 'library-note', title: '图书馆开放时间', category: '参考资料', content: '周末开放' };
    mockApi.respond('GET', '/api/knowledge/items', { json: { items: [record], total: 1 } });
    await visit(page, 'knowledge-management');
    const row = page.getByRole('row').filter({ hasText: record.title });
    const actions = row.getByRole('button');
    await expect(actions).toHaveCount(3);
    for (const [lang, choice, edit, remove] of [
        ['zh-CN', null, '编辑', '删除'],
        ['en-US', 'English', 'Edit', 'Delete'],
        ['ru-RU', 'Русский', 'Изменить', 'Удалить'],
        ['ar-SA', 'العربية', 'تعديل', 'حذف'],
    ]) {
        if (!includeLocale(lang)) continue;
        if (choice) {
            const current = await page.locator('html').getAttribute('lang');
            await page.getByRole('banner').getByRole('button', { name: current, exact: true }).click();
            await page.getByRole('menuitemradio', { name: choice, exact: true }).click();
        }
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(actions.nth(2)).toHaveAccessibleName(remove);
        await expect.soft(actions.nth(1)).toHaveAccessibleName(edit, { timeout: 1500 });
    }
    expect(mockApi.writes()).toEqual([]);
});
