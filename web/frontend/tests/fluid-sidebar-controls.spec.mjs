import { expect, label, test, visit } from './fixtures.mjs';

test('desktop sidebar toggle announces its state and remains focused as the rail changes width', async ({ page, mockApi }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await visit(page, 'asset-library');
    const sidebar = page.getByRole('complementary');
    const toggle = key => sidebar.getByRole('button', { name: label('nav.' + key, key === 'collapse' ? '收起菜单' : '展开菜单'), exact: true });
    const expanded = toggle('collapse');
    await expect(expanded).toHaveAttribute('aria-expanded', 'true');
    const id = await expanded.getAttribute('aria-controls');
    expect(id).toBeTruthy();
    const target = sidebar.locator(`[id=${JSON.stringify(id)}]`);
    await expect(target.getByRole('menuitem', { name: label('nav.assets'), exact: true })).toBeVisible();
    await expanded.press('Enter');
    await expect(sidebar).toHaveCSS('width', '64px');
    await expect(toggle('expand')).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle('expand')).toBeFocused();
    await toggle('expand').press('Space');
    await expect(sidebar).toHaveCSS('width', '224px');
    await expect(toggle('collapse')).toBeFocused();
    await sidebar.getByRole('button', { name: 'CyberStrikeAI' }).click();
    await expect(page).toHaveURL(/#\/dashboard$/);
    expect(mockApi.writes()).toEqual([]);
});
