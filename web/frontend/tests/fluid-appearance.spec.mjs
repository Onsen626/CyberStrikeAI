import { visitSectionFixture } from './retired-section.mjs';
import { includeLocale } from './ci-scope.mjs';
import { test, expect, READ_PERMISSIONS, label } from './fixtures.mjs';

const languages = [['zh-CN', '简体中文'], ['en-US', 'English'], ['ru-RU', 'Русский'], ['ar-SA', 'العربية']];
const combo = (main, text) => main.getByRole('combobox').filter({ hasText: text });

for (const width of [390, 1440]) {
    test.describe(`${width}px`, () => {
        test.use({ viewport: { width, height: 900 }, appPermissions: READ_PERMISSIONS });

        test('theme selection follows the OS only in system mode and survives refresh', async ({ page, mockApi }) => {
            const main = await visitSectionFixture(page, 'appearance');
            const html = page.locator('html');
            const choice = id => main.getByRole('radio', { name: label('theme.' + id), exact: true });
            const current = main.getByText(new RegExp('^' + label('settings.currentTheme', '当前生效') + '：'));
            const show = async (preference, resolved) => {
                await expect(html).toHaveAttribute('data-theme-preference', preference);
                await expect(html).toHaveAttribute('data-theme', resolved);
                await expect(choice(preference)).toBeChecked();
                await expect(main.getByText('preference = ' + preference, { exact: true })).toBeVisible();
                await expect(current).toContainText(label('theme.' + resolved));
            };
            // Before any interaction, all three choices must be directly available on one row.
            await expect(main.getByRole('radio')).toHaveCount(3);
            const tops = [];
            for (const id of ['system', 'light', 'dark']) {
                await expect(choice(id)).toBeInViewport({ ratio: 1 });
                tops.push((await choice(id).boundingBox()).y);
            }
            expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(2);
            await show('system', 'light');
            await page.emulateMedia({ colorScheme: 'dark' });
            await show('system', 'dark');
            await choice('light').click();
            await expect(choice('light')).toBeFocused();
            await show('light', 'light');
            await choice('light').press('ArrowRight');
            await expect(choice('dark')).toBeFocused();
            await show('dark', 'dark');
            await page.emulateMedia({ colorScheme: 'light' });
            await show('dark', 'dark');
            await page.reload();
            await show('dark', 'dark');
            await choice('dark').press('ArrowLeft');
            await expect(choice('light')).toBeFocused();
            await choice('light').press('ArrowLeft');
            await expect(choice('system')).toBeFocused();
            await show('system', 'light');
            expect(mockApi.writes()).toEqual([]);
        });

        test('language menu keeps the four native names, direction, keyboard access and stored choice', async ({ page, mockApi }) => {
            const main = await visitSectionFixture(page, 'appearance');
            let current = '简体中文';
            for (const [code, name] of [...languages.slice(1), languages[0]]) {
                if (!includeLocale(code)) continue;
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
                    const radios = main.getByRole('radio');
                    await radios.first().press('ArrowLeft');
                    await expect(radios.nth(1)).toBeChecked();
                    await expect(radios.nth(1)).toBeFocused();
                }
                current = name;
            }
            expect(mockApi.writes()).toEqual([]);
        });
    });
}
