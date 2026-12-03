import { expect, label, test, visit } from './fixtures.mjs';

test('desktop account menu opens the existing password panel by keyboard and returns focus on close', async ({ page, mockApi }) => {
    await visit(page, 'dashboard');
    const name = label('auth.userMenu', '用户菜单');
    const change = label('auth.changePassword', '修改密码');
    const trigger = page.getByRole('banner').getByRole('button', { name, exact: true });
    const menu = page.getByRole('menu', { name, exact: true });
    await trigger.focus();
    await page.keyboard.press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: change, exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: change, exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('当前密码', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});
