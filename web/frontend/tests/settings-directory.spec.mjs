import { test, expect, visit, label } from './fixtures.mjs';

const names = [label('settings.nav.basic', '基础配置'), label('settings.nav.models', '模型与工具'), label('nav.toolGuard', '调用拦截')];
const retired = ['token-usage', 'update', 'audit', 'appearance', 'storage'];

test.describe('retired settings bookmarks', () => {
    test.use({ appPermissions: ['auth:self'] });
    for (const key of retired) test(key + ' replaces its history entry and respects config:read', async ({ page, mockApi }) => {
        await visit(page, 'settings?section=models');
        await page.evaluate(key => { location.hash = '/settings?section=' + key + '&source=bookmark'; }, key);
        await expect(page).toHaveURL(/section=basic&source=bookmark$/, { timeout: 2000 });
        const panel = page.getByRole('tabpanel', { name: names[0], exact: true });
        await expect(panel.getByRole('alert')).toContainText('config:read');
        await expect(page.getByRole('tab')).toHaveCount(2);
        await page.goBack();
        await expect(page).toHaveURL(/section=models$/);
        await page.goForward();
        await expect(panel).toBeVisible();
        expect(mockApi.requests.map(r => r.path).filter(p => !['/api/auth/validate', '/api/notifications/summary'].includes(p))).toEqual([]);
    });
});

for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    test(width + 'px ' + theme + ': directory and content placement', async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        const main = await visit(page, 'settings?section=basic');
        const directory = main.getByRole('tablist');
        const tabs = directory.getByRole('tab');
        const panel = main.getByRole('tabpanel', { name: names[0], exact: true });
        await expect(panel.getByText(label('settings.overviewTitle', '当前配置概览'), { exact: true })).toBeVisible();
        const [menu, content] = await Promise.all([directory.boundingBox(), panel.boundingBox()]);
        if (width === 390) expect(menu.y + menu.height).toBeLessThanOrEqual(content.y + 1);
        else expect(menu.x + menu.width).toBeLessThanOrEqual(content.x + 1);
        expect(await main.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        await expect(tabs).toHaveText(names, { timeout: 2000 });
        await expect(page.locator('body')).toHaveAttribute('theme-mode', theme);
        await page.screenshot({ path: info.outputPath('settings-' + width + '-' + theme + '.png') });
        expect(mockApi.writes()).toEqual([]);
    });
}

for (const key of retired) test(key + ': opening a saved address loads only basic configuration', async ({ page, mockApi }) => {
    const main = await visit(page, 'settings?section=' + key);
    await expect(page).toHaveURL(/section=basic$/);
    await expect(main.getByRole('tabpanel', { name: names[0] }).getByText('当前配置概览')).toBeVisible();
    expect(mockApi.requests.every(r => r.method === 'GET' && ['/api/config', '/api/auth/validate', '/api/notifications/summary'].includes(r.path))).toBe(true);
    expect(mockApi.calls('GET', '/api/config').length).toBeGreaterThan(0);
});

test('phone basic configuration keeps each original action inside the visible panel', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 850 });
    const main = await visit(page, 'settings?section=basic');
    const panel = main.getByRole('tabpanel');
    const bounds = await panel.boundingBox();
    for (const action of ['保存并应用', '格式化并校验', '撤销修改', '刷新']) {
        const control = panel.getByRole('button', { name: new RegExp(action) });
        const rect = await control.boundingBox();
        expect(rect.x + rect.width).toBeLessThanOrEqual(bounds.x + bounds.width);
    }
});

test.describe('signed out', () => {
    test.use({ authenticated: false });
    test('a retired bookmark stays behind the login screen', async ({ page, mockApi }) => {
        await page.goto('/static/app/#/settings?section=audit');
        await expect(page.locator('input[type=password]')).toBeVisible();
        await expect(page.getByRole('tablist')).toHaveCount(0);
        expect(mockApi.requests).toEqual([]);
    });
});
