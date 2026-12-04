import { expect, label, test } from './fixtures.mjs';

test.use({ authenticated: false });

for (const field of ['username', 'password']) {
    test(`public login: correcting ${field} clears only its accessible error`, async ({ page, mockApi }) => {
        const blocked = [];
        await page.route('**/*', route => {
            if (route.request().method() === 'GET') return route.fallback();
            blocked.push(route.request().method() + ' ' + new URL(route.request().url()).pathname);
            return route.abort('blockedbyclient');
        });
        await page.setViewportSize({ width: field === 'password' ? 390 : 1440, height: 900 });
        await page.goto('/static/app/');
        const form = page.locator('.cs-login-form');
        const input = name => form.getByLabel(label('login.' + name, name === 'username' ? '用户名' : '密码'), { exact: true });
        const message = name => label('login.' + name + 'Required', name === 'username' ? '请输入用户名' : '请输入密码');
        const other = field === 'username' ? 'password' : 'username';

        await expect(input('username')).toHaveAttribute('autocomplete', 'username');
        await expect(input('password')).toHaveAttribute('autocomplete', 'current-password');
        await expect(input('password')).toHaveAttribute('type', 'password');
        for (const name of ['username', 'password']) {
            await page.keyboard.press('Tab');
            await expect(input(name)).toBeFocused();
            const box = form.locator('.cs-login-input').filter({ has: page.locator(`input[autocomplete="${name === 'password' ? 'current-password' : 'username'}"]`) });
            await expect(box).toHaveCSS('height', '40px');
            await expect(box).toHaveCSS('outline-style', 'solid');
            await expect(box.locator(':scope > [aria-hidden="true"] svg')).toBeVisible();
            await expect(input(name)).toHaveAccessibleErrorMessage('');
        }
        await input('password').press('Enter'); // The only submission: both fields are empty.
        for (const name of ['username', 'password']) {
            await expect(input(name)).toHaveAttribute('aria-invalid', 'true');
            await expect(input(name)).toHaveAccessibleErrorMessage(message(name));
            await expect(form.getByText(message(name), { exact: true })).toBeVisible();
        }

        await input(field).fill('x');
        await expect(input(field)).toBeFocused();
        await expect(input(field)).not.toHaveAttribute('aria-invalid', 'true');
        await expect(input(field)).toHaveAccessibleErrorMessage('');
        await expect(form.getByText(message(field), { exact: true })).toBeHidden();
        await expect(input(other)).toHaveValue('');
        await expect(input(other)).toHaveAccessibleErrorMessage(message(other));
        expect(blocked).toEqual([]);
        expect(mockApi.writes()).toEqual([]);
    });
}
