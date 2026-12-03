import { test, expect, visit } from './fixtures.mjs';

test('skills: keyboard refresh retains its accessible name, standard size and loading feedback', async ({ page, mockApi }) => {
    const main = await visit(page, 'skills-management');
    const refresh = main.getByRole('button', { name: '刷新', exact: true });
    await expect(refresh).toBeEnabled();
    await expect(refresh).toHaveCSS('height', '36px');
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    mockApi.respond('GET', '/api/skills', async () => {
        await wait;
        return { json: { skills: [], total: 0 } };
    });
    await refresh.focus();
    await refresh.press('Enter');
    try {
        await expect(refresh).toBeDisabled();
        await expect(refresh).toHaveAttribute('aria-busy', 'true');
    } finally {
        release();
    }
    await expect(refresh).toBeEnabled();
});

test('skills: button uses system theme, visible keyboard focus and reduced transitions', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const main = await visit(page, 'skills-management');
    const refresh = main.getByRole('button', { name: '刷新', exact: true });
    await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(refresh).toHaveCSS('color', 'rgb(245, 245, 245)');
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(refresh).toHaveCSS('color', 'rgb(23, 23, 23)');
    await page.keyboard.press('Tab');
    await refresh.focus();
    await expect(refresh).toBeFocused();
    await expect(refresh).toHaveCSS('outline-style', 'solid');
    await expect(refresh).toHaveCSS('transition-duration', '0s');
});
