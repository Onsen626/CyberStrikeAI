import { test, expect, visit, READ_PERMISSIONS, label } from './fixtures.mjs';

const route = 'settings?section=appearance';
const languages = [['zh-CN', '简体中文'], ['en-US', 'English'], ['ru-RU', 'Русский'], ['ar-SA', 'العربية']];
const combo = (main, text) => main.getByRole('combobox').filter({ hasText: text });

for (const width of [390, 1440]) {
    test.describe(`${width}px`, () => {
        test.use({ viewport: { width, height: 900 }, appPermissions: READ_PERMISSIONS });

        test('theme selection follows the OS only in system mode and survives refresh', async ({ page, mockApi }) => {
            const main = await visit(page, route);
            const html = page.locator('html');
            const trigger = main.getByRole('combobox', { name: label('theme.titleSystem', '外观主题'), exact: true });
            const badge = main.getByRole('status').filter({ hasText: label('settings.currentTheme', '当前生效') });
            const show = async (preference, resolved) => {
                await expect(html).toHaveAttribute('data-theme-preference', preference);
                await expect(html).toHaveAttribute('data-theme', resolved);
                await expect(main.getByText('preference = ' + preference, { exact: true })).toBeVisible();
                await expect(badge).toContainText(label('theme.' + resolved));
                await expect(trigger).toContainText(label('theme.' + preference));
            };
            await show('system', 'light');
            await page.emulateMedia({ colorScheme: 'dark' });
            await show('system', 'dark');
            await trigger.press('Enter');
            await expect(page.getByRole('option')).toHaveCount(3);
            await expect(page.getByRole('listbox')).toBeInViewport({ ratio: 1 });
            await page.keyboard.press('Escape');
            await expect(trigger).toBeFocused();
            await trigger.press('Enter');
            await page.getByRole('option', { name: label('theme.light'), exact: true }).click();
            await show('light', 'light');
            await expect(trigger).toHaveAttribute('aria-expanded', 'false');
            await trigger.press('Enter');
            await expect(page.getByRole('option').last()).toBeVisible();
            await page.keyboard.press('End');
            await page.keyboard.press('Enter');
            await show('dark', 'dark');
            await page.emulateMedia({ colorScheme: 'light' });
            await show('dark', 'dark');
            await page.reload();
            await show('dark', 'dark');
            await trigger.press('Enter');
            await expect(page.getByRole('option').first()).toBeVisible();
            await page.keyboard.press('Home');
            await page.keyboard.press('Enter');
            await show('system', 'light');
            expect(mockApi.writes()).toEqual([]);
        });

        test('language menu keeps the four native names, direction, keyboard access and stored choice', async ({ page, mockApi }) => {
            const main = await visit(page, route);
            let current = '简体中文';
            for (const [code, name] of [...languages.slice(1), languages[0]]) {
                const trigger = combo(main, current);
                await trigger.press('Enter');
                await expect(page.getByRole('option')).toHaveText(languages.map(([, text]) => text));
                await expect(page.getByRole('listbox')).toBeInViewport({ ratio: 1 });
                const option = page.getByRole('option', { name, exact: true });
                await option.press('Enter');
                await expect(page.locator('html')).toHaveAttribute('lang', code);
                await expect(page.locator('html')).toHaveAttribute('dir', code === 'ar-SA' ? 'rtl' : 'ltr');
                const selected = combo(main, name);
                await expect(selected).toBeFocused();
                await expect(selected).toBeInViewport({ ratio: 1 });
                await expect(main.getByText(code, { exact: true })).toBeInViewport({ ratio: 1 });
                expect(await page.evaluate(() => localStorage.getItem('csai_lang'))).toBe(code);
                if (code === 'ar-SA') {
                    await page.reload();
                    await expect(selected).toBeVisible();
                    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
                }
                current = name;
            }
            expect(mockApi.writes()).toEqual([]);
        });
    });
}
