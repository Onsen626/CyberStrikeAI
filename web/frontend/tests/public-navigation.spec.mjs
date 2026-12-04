import { test, expect, label, visit, screenshot } from './fixtures.mjs';

const button = (container, name) => container.getByRole('button', { name, exact: true });

for (const [permission, destination] of [['chat:read', 'chat'], ['assessments:read', 'deep-assessments'], ['mcp:read', 'mcp-management'], ['config:read', 'settings']]) {
    test.describe(permission, () => {
        test.use({ appPermissions: ['auth:self', permission] });
        test('opens the first permitted visible page', async ({ page }) => {
            await page.goto('./');
            await expect(page).toHaveURL(new RegExp('#/' + destination + '$'));
            const nav = page.locator('.cs-sider');
            await expect(button(nav, 'Chat')).toHaveCount(permission === 'chat:read' ? 1 : 0);
            await expect(button(page.getByRole('banner'), label('nav.settings'))).toHaveCount(permission === 'config:read' ? 1 : 0);
        });
    });
}

for (const width of [1440, 390]) {
    test(`public navigation at ${width}px`, async ({ page, mockApi }, info) => {
        const mobile = width === 390;
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await visit(page, 'dashboard');
        const header = page.getByRole('banner');
        const settings = button(header, label('nav.settings'));
        await expect(settings).toBeVisible();
        await button(header, label('theme.system')).click();
        await page.getByRole('menuitemradio', { name: label('theme.dark'), exact: true }).click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        await settings.focus();
        await settings.press('Enter');
        await expect(page).toHaveURL(/#\/settings$/);
        await visit(page, 'chat');
        const open = button(header, label('common.expandPanel'));
        if (mobile) await open.click();
        const nav = mobile ? page.getByRole('dialog') : page.locator('.cs-sider');
        for (const key of ['dashboard', 'tasks', 'assetOverview', 'settings', 'mcpMonitor', 'projects']) {
            await expect(button(nav, label('nav.' + key))).toHaveCount(0);
        }
        await button(nav, 'MCP').click();
        await expect(button(nav, label('nav.mcpManagement'))).toBeVisible();
        await expect(button(nav, label('nav.mcpMonitor'))).toHaveCount(0);
        await screenshot(page, info, mobile ? 'mobile-menu-dark' : 'desktop-menu-dark');
        if (!mobile) {
            await button(nav, label('nav.collapse', '收起菜单')).click();
            await expect(nav).toHaveCSS('width', '64px');
            await button(nav, 'Chat').focus();
            await screenshot(page, info, 'desktop-rail-dark');
        }
        await button(nav, '任务').press('Enter');
        await expect(page).toHaveURL(/#\/deep-assessments$/);
        if (mobile) await expect(nav).toBeHidden();
        await page.goto('./#/mcp-monitor');
        await expect(page.getByRole('main')).toContainText('404');
        expect(mockApi.calls('GET', '/api/monitor')).toEqual([]);
        expect(mockApi.writes()).toEqual([]);
    });
}

test.describe('account with no visible destination', () => {
    test.use({ appPermissions: ['auth:self'] });
    test('home explains the missing permission without loading a hidden page', async ({ page, mockApi }) => {
        await page.goto('./');
        await expect(page.getByRole('main').getByRole('heading', { name: '403' })).toBeVisible();
        await expect(page.locator('.cs-sider').getByRole('region')).toHaveCount(0);
        expect(mockApi.calls('GET', '/api/conversations')).toEqual([]);
        expect(mockApi.calls('GET', '/api/deep-assessments')).toEqual([]);
    });
});
