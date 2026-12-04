import { test, expect, label, screenshot } from './fixtures.mjs';

test.use({ authenticated: false });
for (const width of [390, 1440]) {
    for (const theme of ['light', 'dark']) {
        test(`login headings and supporting text at ${width}px, ${theme}`, async ({ page, mockApi }, info) => {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme: theme });
            await page.goto('/static/app/');
            const heading = page.getByRole('heading', { level: 1, name: label('login.welcome', '欢迎回来') });
            const story = page.locator('.cs-login-story');
            const artwork = story.locator('.cs-login-artwork');
            await expect(heading).toBeVisible();
            await expect(heading).toHaveCSS('font-size', width === 390 ? '24px' : '28px');
            if (width === 390) {
                await expect(artwork).toBeHidden();
                await expect(story.locator('.cs-login-brand')).toHaveText('Penny');
            } else {
                await expect(artwork).toBeVisible();
                await expect(artwork).toHaveAttribute('alt', 'Penny');
                await expect.poll(() => artwork.evaluate(image => [image.naturalWidth, image.naturalHeight])).toEqual([1189, 1323]);
                await expect(artwork).toHaveCSS('object-fit', 'cover');
                await expect(artwork).toHaveCSS('object-position', '0% 0%');
                await expect(story.locator('.cs-login-brand')).toBeHidden();
            }
            const hint = page.getByText(label('login.welcomeHint', '登录你的安全工作台，继续探索。'), { exact: true });
            await expect(hint).toHaveCSS('line-height', '20px');
            await expect(hint).toHaveCSS('color', theme === 'dark' ? 'rgb(161, 161, 170)' : 'rgb(89, 86, 96)');
            await expect(heading).toHaveCSS('font-family', /Inter Variable/, { timeout: 1000 });
            await expect(hint).toHaveCSS('font-family', /Inter Variable/);
            await screenshot(page, info, `login-${width}-${theme}`);
            expect(mockApi.writes()).toEqual([]);
        });
    }
}
