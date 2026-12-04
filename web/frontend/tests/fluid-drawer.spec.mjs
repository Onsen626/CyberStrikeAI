import { test, expect, label, visit } from './fixtures.mjs';

const userMenu = page => page.getByRole('button', { name: label('auth.userMenu', '用户菜单'), exact: true });
const passwordDialog = page => page.getByRole('dialog', { name: label('auth.changePassword', '修改密码'), exact: true });

async function openPassword(page) {
    await userMenu(page).click();
    await page.getByRole('menu').getByRole('menuitem', { name: label('auth.changePassword', '修改密码'), exact: true }).click();
    const dialog = passwordDialog(page);
    await expect(dialog).toBeVisible();
    return dialog;
}

for (const theme of ['light', 'dark']) {
    test(theme + ': desktop account drawer saves once, stays open during a pending save and returns focus', async ({ page, mockApi }) => {
        let releaseSave;
        const pending = new Promise(resolve => { releaseSave = resolve; });
        mockApi.respond('POST', '/api/auth/change-password', async () => {
            await pending;
            return { json: { ok: true } };
        });

        await page.emulateMedia({ colorScheme: theme });
        await visit(page, 'dashboard');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const dialog = await openPassword(page);
        await expect(dialog).not.toHaveCSS('box-shadow', 'none');
        await expect(dialog).toHaveCSS('outline-width', '1px');
        await expect(dialog).toHaveCSS('background-color', theme === 'dark' ? 'rgb(26, 26, 36)' : 'rgb(255, 255, 255)');
        await expect(dialog).toHaveCSS('width', '420px');
        await expect.poll(async () => {
            const bounds = await dialog.boundingBox();
            return Math.abs(bounds.x + bounds.width - page.viewportSize().width);
        }).toBeLessThanOrEqual(1);

        await dialog.getByLabel('当前密码', { exact: true }).fill('fixture-old-123');
        await dialog.getByLabel('新密码', { exact: true }).fill('fixture-new-456');
        await dialog.getByLabel('确认新密码', { exact: true }).fill('fixture-new-456');
        const save = dialog.getByRole('button', { name: label('common.save', '保存'), exact: true });
        try {
            await save.click();
            await expect(save).toBeDisabled();
            await page.mouse.click(24, 75);
            await expect(dialog).toBeVisible();
            expect(mockApi.calls('POST', '/api/auth/change-password')).toHaveLength(1);
        } finally {
            releaseSave();
        }
        await expect(dialog).toBeHidden();
        await expect(userMenu(page)).toBeFocused();
        expect(mockApi.writes().map(({ method, path }) => [method, path])).toEqual([
            ['POST', '/api/auth/change-password']
        ]);
    });
}

test('drawer without footer honors its Escape option and restores focus on explicit close', async ({ page, mockApi }) => {
    await visit(page, 'dashboard');
    await page.evaluate(async () => {
        const { mountDrawerFixture } = await import('/static/app/tests/components/fluid-drawer-fixture.jsx');
        const host = document.createElement('div');
        document.body.prepend(host);
        mountDrawerFixture(host);
    });
    const trigger = page.getByRole('button', { name: '查看测试记录', exact: true });
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: '测试记录', exact: true });
    await expect(dialog).toHaveCSS('width', '320px');
    await expect(dialog.getByRole('button')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '关闭', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});
