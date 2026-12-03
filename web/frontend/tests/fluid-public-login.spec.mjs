import { expect, label, test } from './fixtures.mjs';

test.use({ authenticated: false });

test('Enter submits once and the submit button stays disabled while login is pending', async ({ page, mockApi }) => {
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    const path = '/api/auth/login';
    const error = 'FAKE 测试登录被拒绝';
    mockApi.respond('POST', path, async () => {
        await pending;
        return { status: 401, json: { error } };
    });

    await page.goto('/static/app/');
    const form = page.locator('.cs-login-form');
    const credentials = { username: 'FAKE_TEST_USER', password: 'FAKE_PASSWORD_NOT_A_CREDENTIAL' };
    const username = form.getByLabel(label('login.username', '用户名'), { exact: true });
    const password = form.getByLabel(label('login.password', '密码'), { exact: true });
    const submit = form.getByRole('button', { name: /登录$/ });
    await expect(username).toHaveAttribute('autocomplete', 'username');
    await expect(password).toHaveAttribute('autocomplete', 'current-password');
    await username.fill(credentials.username);
    await password.fill(credentials.password);
    try {
        await password.press('Enter');
        await expect.poll(() => mockApi.calls('POST', path).map(call => call.body)).toEqual([credentials]);
        await expect(submit).toBeDisabled();
        await expect(submit).toHaveAttribute('aria-busy', 'true');
        await password.press('Enter');
    } finally {
        release();
    }
    await expect(form.getByRole('alert')).toContainText(error);
    await expect(submit).toBeEnabled();
    expect(mockApi.writes().map(call => call.body)).toEqual([credentials]);
});

test('public login at 390px explains empty fields and keeps keyboard focus visible', async ({ page, mockApi }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/static/app/');
    const form = page.locator('.cs-login-form');
    const username = form.getByLabel(label('login.username', '用户名'), { exact: true });
    const password = form.getByLabel(label('login.password', '密码'), { exact: true });
    await page.keyboard.press('Tab');
    await expect(username).toBeFocused();
    await expect(username.locator('xpath=ancestor::*[contains(@class, "cs-login-input")]')).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Tab');
    await expect(password).toBeFocused();
    await page.keyboard.press('Enter');
    const submit = form.getByRole('button', { name: /登录$/ });
    await submit.click();
    await expect(form.getByText(label('login.usernameRequired', '请输入用户名'), { exact: true })).toBeVisible();
    await expect(form.getByText(label('login.passwordRequired', '请输入密码'), { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
    expect(mockApi.writes()).toEqual([]);
});
