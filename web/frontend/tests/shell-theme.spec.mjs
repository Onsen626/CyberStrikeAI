import { test, expect, visit, label } from './fixtures.mjs';

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    test(`shell at ${viewport.width}px: deep link, sidebar and portaled menus share the selected theme`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await visit(page, 'settings?section=models');
        const header = page.getByRole('banner');
        await expect(header).toContainText(label('nav.settings', '系统设置'));
        let current = label('theme.system', '跟随系统');
        for (const [name, theme, surface, elevation, background] of [
            [label('theme.dark', '暗色'), 'dark', 'rgb(24, 23, 27)', 'rgb(26, 26, 36)', 'rgb(6, 1, 10)'],
            [label('theme.light', '浅色'), 'light', 'rgb(245, 244, 247)', 'rgb(255, 255, 255)', 'rgb(250, 249, 252)'],
        ]) {
            await header.getByRole('button', { name: current, exact: true }).click();
            await page.getByRole('menuitemradio', { name, exact: true }).click();
            await expect(page.locator('body')).toHaveAttribute('theme-mode', theme);
            await expect(header).toHaveCSS('background-color', surface);
            await expect(page.locator('.cs-shell')).toHaveCSS('background-color', background);
            await expect(page).toHaveURL(/#\/settings\?section=models$/);
            await header.getByRole('button', { name: name, exact: true }).click();
            const menu = page.getByRole('menu').filter({ has: page.getByRole('menuitemradio', { name, exact: true }) });
            await expect(menu).toHaveCSS('background-color', elevation);
            await menu.getByRole('menuitemradio', { name: name, exact: true }).click();
            if (viewport.width < 900) {
                await header.getByRole('button', { name: label('common.expandPanel', '展开面板'), exact: true }).click();
                const dialog = page.getByRole('dialog', { name: label('nav.navigation', '导航') });
                await expect(dialog).toBeVisible();
                await expect(dialog.locator('.cs-sidebar-inner')).toHaveCSS('background-color', surface);
                await dialog.getByRole('button', { name: 'Chat', exact: true }).click();
                await expect(dialog).toBeHidden();
                await page.goto('/static/app/#/settings?section=models');
                await expect(header).toContainText(label('nav.settings', '系统设置'));
            } else {
                await expect(page.getByRole('complementary')).toHaveCSS('background-color', surface);
                await header.getByRole('button', { name: label('auth.userMenu', '用户菜单'), exact: true }).click();
                await page.getByRole('menu').getByRole('menuitem', { name: label('auth.changePassword', '修改密码'), exact: true }).click();
                const password = page.getByRole('dialog', { name: label('auth.changePassword', '修改密码') });
                await expect(password).toHaveCSS('background-color', elevation);
                await page.keyboard.press('Escape');
                await expect(password).toBeHidden();
            }
            current = name;
        }
    });
}

test.describe('shell with a restricted account', () => {
    test.use({ appPermissions: ['auth:self', 'dashboard:read'] });

    test('hidden navigation does not grant access to a direct page link', async ({ page, mockApi }) => {
        await visit(page, 'dashboard');
        const sidebar = page.getByRole('complementary');
        await expect(sidebar.getByRole('button', { name: label('nav.dashboard', '仪表盘'), exact: true })).toHaveCount(0);
        await expect(sidebar.getByRole('button', { name: label('nav.security', '安全防护'), exact: true })).toHaveCount(0);
        const settings = await visit(page, 'settings?section=appearance');
        await expect(settings.getByRole('tab', { name: label('nav.toolGuard'), exact: true })).toHaveCount(0);
        for (const route of ['tool-guard', 'settings?section=tool-guard']) {
            await page.goto(`/static/app/#/${route}`);
            await expect(page).toHaveURL(/#\/settings\?section=tool-guard$/);
            await expect(page.getByRole('main').getByText(label('common.forbidden', '当前账号没有访问该页面的权限'), { exact: true })).toBeVisible();
        }
        expect(mockApi.calls('GET', '/api/tool-guard')).toHaveLength(0);
    });
});

test('a fresh preference uses the dark canvas even on a light system', async ({page}) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await visit(page, 'dashboard');
    await page.evaluate(() => localStorage.removeItem('cyberstrike-theme'));
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'dark');
    await expect(page.locator('.cs-shell')).toHaveCSS('background-color', 'rgb(6, 1, 10)');
});
