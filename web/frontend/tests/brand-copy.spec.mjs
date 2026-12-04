import { test, expect } from './fixtures.mjs';
import { readFileSync } from 'node:fs';

const oldBrand = /cyber[\s-]*strike(?:[\s-]*ai)?/i;
const languages = ['zh-CN', 'en-US', 'ru-RU', 'ar-SA'];

test.describe('login', () => {
    test.use({ authenticated: false });
    test('login shows the product name before authentication', async ({ page }) => {
        await page.goto('/static/app/');
        const brand = page.locator('.cs-login-brand');
        await expect(brand).toBeVisible();
        expect.soft(await brand.innerText()).toBe('Penny');
        expect(await page.title()).toBe('Penny');
    });
});

for (const lang of languages) {
    test(lang + ': navigation, legacy entry and error copy', async ({ page, mockApi }) => {
        mockApi.respond('GET', '/api/system/update', { json: { currentVersion: 'local-test' } });
        const dict = JSON.parse(readFileSync(new URL('../../static/i18n/' + lang + '.json', import.meta.url)));
        const staleKeys = Object.entries(dict).filter(([, section]) => oldBrand.test(JSON.stringify(section))).map(([key]) => key);
        expect.soft(staleKeys).toEqual([]);
        expect.soft(dict.login.title).toContain('Penny');
        await page.goto('/static/app/#/tasks');
        await page.evaluate(lang => localStorage.setItem('csai_lang', lang), lang);
        await page.reload();
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        for (const [route, title] of [
            ['tasks', dict.nav.tasks], ['chat', dict.nav.chat], ['system-update', dict.nav.settings],
            ['api-docs', dict.apiDocs.title], ['missing-brand-test', '工作台']
        ]) {
            await page.goto('/static/app/#/' + route);
            const main = page.locator('#main-content');
            if (route === 'system-update') await expect(page).toHaveURL(/settings\?section=update$/);
            if (route === 'missing-brand-test') await expect(main.getByText('404', { exact: true })).toBeVisible();
            else await expect(main.locator('.cs-page-title, .chat-header-title').first()).toBeVisible();
            await expect(page.getByRole('button', { name: 'Penny', exact: true })).toBeVisible();
            expect.soft(await page.title()).toBe(title + ' · Penny');
            expect.soft(await main.ariaSnapshot()).not.toMatch(oldBrand);
            if (route === 'api-docs') await expect.soft(main.getByText('Penny 开放接口', { exact: true })).toBeVisible({ timeout: 750 });
        }
    });
}
