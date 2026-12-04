import { expect, test, visit } from './fixtures.mjs';

test('desktop language menu selects a locale by keyboard and preserves page and direction', { tag: '@other-locale' }, async ({ page, mockApi }) => {
    await visit(page, 'settings?section=models');
    const header = page.getByRole('banner');
    const trigger = label => header.getByRole('button', { name: label, exact: true });
    const menu = page.getByRole('menu', { name: 'zh-CN', exact: true }).or(
        page.getByRole('menu', { name: 'ar-SA', exact: true })
    );
    const item = name => menu.getByRole('menuitemradio', { name, exact: true });
    await trigger('zh-CN').focus();
    await page.keyboard.press('ArrowDown');
    await expect(item('简体中文')).toBeFocused();
    await expect(item('简体中文')).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('End');
    await expect(item('العربية')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu).toBeHidden();
    await expect(trigger('ar-SA')).toBeFocused();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page).toHaveURL(/#\/settings\?section=models$/);
    await page.reload();
    await expect(trigger('ar-SA')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar-SA');
    expect(mockApi.writes()).toEqual([]);
});
