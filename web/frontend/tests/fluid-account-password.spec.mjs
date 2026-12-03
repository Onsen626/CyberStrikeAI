import { expect, label, test, visit } from './fixtures.mjs';

const endpoint = '/api/auth/change-password';
const fields = [
    [label('auth.currentPassword', '当前密码'), 'current-password', 'fixture-current'],
    [label('auth.newPassword', '新密码'), 'new-password', 'fixture-replacement'],
    [label('auth.confirmPassword', '确认新密码'), 'new-password', 'fixture-replacement']
];

async function openPanel(page) {
    await visit(page, 'dashboard');
    await page.getByRole('button', { name: label('auth.userMenu', '用户菜单'), exact: true }).click();
    await page.getByRole('menuitem', { name: label('auth.changePassword', '修改密码'), exact: true }).click();
    const panel = page.locator('.cs-shell-drawer:visible');
    await expect(panel).toBeVisible();
    return panel;
}

for (const width of [1440, 390]) {
    test(`password fields expose labels, masked input and autofill at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const panel = await openPanel(page);
        for (const [name, hint] of fields) {
            const input = panel.getByLabel(name, { exact: true });
            await expect(input).toHaveAccessibleName(width === 390 ? `${name}*` : name);
            await expect(input).toHaveAttribute('type', 'password');
            await expect(input).toHaveAttribute('autocomplete', hint);
        }
        await expect(panel.locator('.cs-fluid-text-field')).toHaveCount(width === 390 ? 0 : 3);
    });
}

test('empty fields and unmatched confirmation prevent a password request', async ({ page, mockApi }) => {
    const panel = await openPanel(page);
    const save = panel.getByRole('button', { name: label('common.save', '保存'), exact: true });
    await save.click();
    await expect(panel.getByText(label('auth.required', '必填'), { exact: true })).toHaveCount(2);
    await expect(panel.getByText(label('auth.passwordMin', '至少 8 位'), { exact: true })).toBeVisible();
    for (const [name, , draft] of fields) await panel.getByLabel(name, { exact: true }).fill(draft);
    await panel.getByLabel(fields[2][0], { exact: true }).fill('fixture-mismatch');
    await save.click();
    await expect(panel.getByText(label('auth.passwordMismatch', '两次输入不一致'), { exact: true })).toBeVisible();
    expect(mockApi.writes()).toEqual([]);
});

test('a pending submit sends one request and a failed response preserves all three entries for retry', async ({ page, mockApi }) => {
    let finish;
    const pending = new Promise(resolve => { finish = resolve; });
    mockApi.respond('POST', endpoint, () => pending);
    const panel = await openPanel(page);
    for (const [name, , draft] of fields) await panel.getByLabel(name, { exact: true }).fill(draft);
    const save = panel.getByRole('button', { name: label('common.save', '保存'), exact: true });
    await save.click();
    try {
        await expect.poll(() => mockApi.calls('POST', endpoint).length).toBe(1);
        await expect(save).toBeDisabled();
        await panel.getByLabel(fields[2][0], { exact: true }).press('Enter');
    } finally {
        finish({ status: 503, json: { error: '示例保存失败' } });
    }
    await expect(page.getByText('示例保存失败', { exact: true })).toBeVisible();
    await expect(save).toBeEnabled();
    for (const [name, , draft] of fields) await expect(panel.getByLabel(name, { exact: true })).toHaveValue(draft);
    const calls = mockApi.calls('POST', endpoint);
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toEqual({ oldPassword: fields[0][2], newPassword: fields[1][2] });
    mockApi.respond('POST', endpoint, { json: {} });
    await save.click();
    await expect(panel).toBeHidden();
    expect(mockApi.calls('POST', endpoint)).toHaveLength(2);
});
