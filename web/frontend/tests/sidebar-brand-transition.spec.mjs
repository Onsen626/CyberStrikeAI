import { expect, label, test, visit } from './fixtures.mjs';

test('expanding keeps the small brand visible while the wordmark is loading', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('csai-nav-collapsed', '1'));
    let releaseWordmark;
    const wordmarkGate = new Promise(resolve => { releaseWordmark = resolve; });
    await page.route('**/static/penny-wordmark.png', async route => {
        await wordmarkGate;
        await route.continue();
    });
    const loaded = locator => locator.evaluate(image => image.complete && image.naturalWidth > 0);
    try {
        await visit(page, 'chat');
        const side = page.getByRole('complementary');
        const brand = side.getByRole('button', { name: 'Penny', exact: true });
        const mark = brand.locator('img[src$="/penny-mark.png"]');
        const wordmark = brand.locator('img[src$="/penny-wordmark.png"]');
        const toggle = side.getByRole('button', { name: label('nav.expand', '展开菜单'), exact: true });
        await expect(mark).toBeVisible();
        await expect.poll(() => loaded(mark)).toBe(true);
        await toggle.press('Enter');
        await expect(side).toHaveCSS('width', '224px');
        await expect(mark).toBeVisible({ timeout: 1500 });
        expect(await loaded(mark)).toBe(true);
        await expect(wordmark).toBeHidden();
        await expect(side.getByRole('button', { name: label('nav.collapse', '收起菜单'), exact: true })).toBeFocused();
        releaseWordmark();
        await expect(wordmark).toBeVisible();
        await expect(mark).toBeHidden();
        expect(await loaded(wordmark)).toBe(true);
    } finally {
        releaseWordmark();
    }
});
