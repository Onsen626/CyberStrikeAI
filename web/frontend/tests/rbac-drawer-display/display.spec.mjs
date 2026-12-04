import { desktopCi } from '../ci-scope.mjs';
import { test, expect } from '@playwright/test';

for (const panel of ['legacy', 'fluid']) {
    for (const width of [820, 620, 560]) {
        test(`${panel} ${width}: ordinary draft, menus, cancellation and focus`, async ({ page, baseURL }) => {
            const origin = new URL(baseURL).origin;
            const blocked = [], errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.route('**/*', route => {
                const req = route.request(), url = new URL(req.url());
                if (req.method() === 'GET' && url.origin === origin && !url.pathname.startsWith('/api/'))
                    return route.continue();
                blocked.push(req.method() + ' ' + url.href);
                return route.abort();
            });
            await page.goto(`/static/app/tests/rbac-drawer-display/index.html?panel=${panel}&width=${width}&bodyMenu=${process.env.RBAC_TEST_BODY_MENU || '0'}`);
            const trigger = page.getByRole('button', { name: '打开资料' });
            const dialog = page.getByRole('dialog', { name: '普通资料' });
            await trigger.focus();
            await page.keyboard.press('Enter');
            await expect(dialog).toBeVisible();
            await expect.poll(async () => Math.round((await dialog.boundingBox()).width)).toBe(width);
            const title = dialog.getByLabel('标题');
            await expect(title).toHaveValue('原始标题');
            await title.fill('未提交的草稿');
            const menu = dialog.getByRole('combobox').first();
            await menu.click();
            await expect(page.getByRole('listbox')).toBeVisible();
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('Escape');
            await expect(page.getByRole('listbox')).toBeHidden();
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
            await trigger.press('Enter');
            await expect(title).toHaveValue('原始标题');
            await title.fill('未提交的草稿');
            await menu.click();
            const option = page.getByRole('option').filter({ hasText: '书签' });
            await option.click({ timeout: 2500 });
            await expect(menu).toContainText('书签');
            await title.click();
            await expect(title).toHaveValue('未提交的草稿');
            if (width === 560) {
                const tags = dialog.getByRole('combobox').last();
                await tags.click();
                await page.getByRole('option').filter({ hasText: '画册' }).click({ timeout: 2500 });
                await expect(tags).toContainText('画册');
                await title.click();
                await dialog.getByRole('button', { name: '模拟等待' }).click();
                await expect(dialog.getByRole('button', { name: '取消' })).toBeDisabled();
                await page.keyboard.press('Escape');
                await expect(dialog).toBeVisible();
                await dialog.getByRole('button', { name: '模拟等待' }).click();
            }
            await dialog.getByRole('button', { name: '取消' }).click();
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
            await trigger.press('Enter');
            await expect(title).toHaveValue('原始标题');
            await expect(menu).not.toContainText('书签');
            await title.focus();
            await page.keyboard.press('Tab');
            expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
            await page.keyboard.press('Escape');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
            const another = page.getByRole('button', { name: '查看另一份资料' });
            await another.click();
            await expect(title).toHaveValue('原始标题');
            // Exercise local callback vs. external form-id submit; the fixture has no API client.
            await dialog.getByRole('button', { name: '确定' }).click();
            await expect(page.getByLabel('本地确认次数')).toHaveText('1');
            await dialog.getByRole('button', { name: '取消' }).click();
            await expect(dialog).toBeHidden();
            await expect(another).toBeFocused();
            if (!desktopCi) {
                await page.setViewportSize({ width: 390, height: 844 });
                await another.press('Enter');
                await expect.poll(async () => Math.round((await dialog.boundingBox()).width)).toBe(390);
                await dialog.focus();
                await page.keyboard.press('Shift+Tab');
                await expect(dialog.getByRole('button', { name: '确定' })).toBeFocused();
                await page.keyboard.press('Tab');
                expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
                await dialog.getByRole('button', { name: '取消' }).click();
                await expect(dialog).toBeHidden();
                await expect(another).toBeFocused();
            }
            expect(blocked).toEqual([]);
            expect(errors).toEqual([]);
        });
    }
}
