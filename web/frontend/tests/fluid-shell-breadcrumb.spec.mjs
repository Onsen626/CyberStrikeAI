import { expect, label, test, visit } from './fixtures.mjs';

test('desktop public breadcrumb exposes a real workspace link and announces the current page', async ({ page, mockApi }) => {
    await visit(page, 'asset-library');
    const trail = page.getByRole('banner').getByRole('navigation');
    const workspace = trail.getByRole('link', { name: label('nav.groupWorkspace', '工作台'), exact: true });
    await expect(workspace).toHaveAttribute('href', '#/dashboard');
    await expect(trail.locator('[aria-current="page"]')).toHaveText(label('nav.assetLibrary'));
    await workspace.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/dashboard$/);
    expect(mockApi.writes()).toEqual([]);
});

test('mobile public breadcrumb keeps only the existing current-page label', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await visit(page, 'asset-library');
    const trail = page.getByRole('banner').getByRole('navigation');
    await expect(trail.locator('[aria-current="page"]')).toHaveText(label('nav.assetLibrary'));
    await expect(trail.getByRole('link', { name: label('nav.groupWorkspace', '工作台'), exact: true })).toBeHidden();
});
