import { expect, label, test, visit } from './fixtures.mjs';

const account = { id: 'library-reader', username: 'library-reader', display_name: '读者示例' };
const fields = [
    ['auth.currentPassword', 'oldPassword', 'current-password'],
    ['auth.newPassword', 'newPassword', 'new-password'],
    ['auth.confirmPassword', 'confirmPassword', 'new-password']
];

test.use({ appPermissions: ['auth:self', 'dashboard:read'] });
for (const theme of ['light', 'dark']) {
    test('mobile reader avatar and password draft in ' + theme, async ({ page, mockApi }, testInfo) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ colorScheme: theme });
        mockApi.respond('GET', '/api/auth/validate', (_, url) => {
            const response = mockApi.reads.get(url.pathname);
            return { json: { ...response, user: account } };
        });
        await page.route('**/*', route => {
            const req = route.request();
            if (req.method() === 'GET') return route.fallback();
            mockApi.unexpected.push(req.method() + ' ' + req.url());
            return route.abort('blockedbyclient');
        });
        await visit(page, 'dashboard');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const shell = page.getByRole('banner');
        const trigger = shell.getByRole('button', { name: label('auth.userMenu', '用户菜单'), exact: true });
        const avatar = trigger.locator('.cs-user-avatar, .semi-avatar');
        const avatarText = avatar.locator('.semi-avatar-label');
        await expect(avatar).toHaveText('读');
        await expect(trigger.locator('.cs-user-name')).toHaveText(account.display_name);
        await expect(trigger.locator('.cs-user-name')).toBeHidden();
        await expect(avatar).toHaveCSS('width', '24px');
        await expect(avatar).toHaveCSS('height', '24px');
        await expect(avatar).toHaveCSS('border-radius', '50%');
        await expect(avatar).toHaveCSS('background-color', theme === 'light' ? 'rgb(222, 220, 227)' : 'rgb(58, 58, 68)');
        await expect(avatar).toHaveCSS('color', theme === 'light' ? 'rgb(24, 23, 27)' : 'rgb(255, 255, 255)');
        await expect(await avatarText.count() ? avatarText : avatar).toHaveCSS('font-size', '10px');
        await expect(await avatarText.count() ? avatarText : avatar).toHaveCSS('line-height', '15px');

        const change = label('auth.changePassword', '修改密码');
        const open = async () => {
            await trigger.focus();
            await page.keyboard.press('ArrowDown');
            const item = page.getByRole('menuitem', { name: change, exact: true });
            await expect(item).toBeFocused();
            await page.keyboard.press('Enter');
        };
        await open();
        const dialog = page.getByRole('dialog', { name: change, exact: true });
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveClass(/cs-fluid-drawer/, { timeout: 1000 });
        const names = fields.map(([title], i) => label(title, ['当前密码', '新密码', '确认新密码'][i]));
        const inputs = names.map(name => dialog.getByLabel(name, { exact: true }));
        const geometry = await Promise.all(inputs.map(input => input.evaluate(el => {
            const r = el.getBoundingClientRect();
            const origin = el.closest('[role="dialog"]').getBoundingClientRect();
            return [r.x - origin.x, r.y - origin.y, r.width, r.height].map(n => Math.round(n));
        })));
        console.log('mobile layout', theme, JSON.stringify(geometry));
        expect(geometry).toEqual([[25, 105, 340, 30], [25, 185, 340, 30], [25, 265, 340, 30]]);
        await testInfo.attach('mobile-input-boxes', { body: JSON.stringify(geometry), contentType: 'application/json' });
        for (const [i, input] of inputs.entries()) {
            await expect(input).toHaveAccessibleName(names[i] + '*');
            await expect(input).toHaveAttribute('id', fields[i][1]);
            await expect(input).toHaveAttribute('type', 'password');
            await expect(input).toHaveAttribute('autocomplete', fields[i][2]);
            await expect(input).toHaveValue('');
        }
        await inputs[0].focus();
        await page.keyboard.press('Tab');
        await expect(inputs[1]).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(inputs[2]).toBeFocused();
        const save = dialog.getByRole('button', { name: label('common.save', '保存'), exact: true });
        const footerButtons = dialog.locator('.cs-fluid-drawer-footer').getByRole('button');
        expect(await footerButtons.evaluateAll(nodes => nodes.map(el => {
            const r = el.getBoundingClientRect();
            return [r.x, r.y, r.width, r.height].map(Math.round);
        }))).toEqual([[254, 796, 52, 32], [314, 796, 52, 32]]);
        await save.press('Enter');
        await expect(dialog.getByText(label('auth.required', '必填'), { exact: true })).toHaveCount(2);
        await expect(dialog.getByText(label('auth.passwordMin', '至少 8 位'), { exact: true })).toBeVisible();
        await inputs[1].fill('x');
        await inputs[2].fill('y');
        await save.press('Enter');
        await expect(dialog.getByText(label('auth.passwordMismatch', '两次输入不一致'), { exact: true })).toBeVisible();
        await expect(inputs[0]).toBeEmpty();
        const slots = await Promise.all(inputs.map(input => input.getAttribute('data-slot')));
        await dialog.getByRole('button', { name: label('common.cancel', '取消'), exact: true }).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused({ timeout: 1500 });
        await open();
        for (const input of inputs) await expect(input).toHaveValue('');
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused({ timeout: 1500 });
        expect(mockApi.requests.every(r => r.method === 'GET')).toBe(true);
        expect(mockApi.requests.some(r => r.path === '/api/auth/change-password')).toBe(false);
        expect.soft(slots).toEqual(['input', 'input', 'input']);
        await expect(avatar).toHaveClass(/cs-user-avatar/, { timeout: 500 });
    });
}
