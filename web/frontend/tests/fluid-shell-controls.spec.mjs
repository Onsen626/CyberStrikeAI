import { expect, label, test, visit } from './fixtures.mjs';

test('desktop theme menu can change preferences by keyboard and returns focus on Escape and selection', async ({ page, mockApi }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await visit(page, 'dashboard');
    const header = page.locator('.cs-header');
    const system = label('theme.system');
    const dark = label('theme.dark');
    const trigger = header.getByRole('button', { name: system, exact: true });
    await trigger.focus();
    await page.keyboard.press('ArrowDown');
    const menu = page.getByRole('menu', { name: system, exact: true }).or(
        page.getByRole('menu', { name: dark, exact: true })
    );
    const option = name => menu.getByRole('menuitemradio', { name, exact: true });
    await expect(option(system)).toBeFocused();
    await expect(option(system)).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    await page.keyboard.press('ArrowDown');
    await expect(option(system)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(option(dark)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(header.getByRole('button', { name: dark, exact: true })).toBeFocused();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'dark');
    expect(mockApi.writes()).toEqual([]);
});

test('theme and language controls keep visible icons on desktop and mobile', async ({ page }) => {
    await visit(page, 'dashboard');
    const banner = page.getByRole('banner');
    for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 844 });
        for (const name of [label('theme.system'), 'zh-CN']) {
            const icon = banner.getByRole('button', { name, exact: true }).locator('svg');
            await expect(icon).toBeVisible();
            const box = await icon.boundingBox();
            expect(box.width).toBeGreaterThanOrEqual(12);
            expect(box.height).toBeGreaterThanOrEqual(12);
        }
    }
});
