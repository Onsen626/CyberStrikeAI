import { expect, label, test, visit } from './fixtures.mjs';

const summaryPath = '/api/notifications/summary';
const readPath = '/api/notifications/read';

test('public notifications panel supports keyboard dismissal and restores focus', async ({ page, mockApi }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await visit(page, 'dashboard');
    const title = label('notifications.title', '通知');
    const bell = page.getByRole('button', { name: title, exact: true });
    const panel = page.getByRole('dialog', { name: title, exact: true });
    await bell.hover();
    await expect(panel).toBeHidden();
    await bell.press('Enter');
    await expect(panel).toBeVisible();
    await expect(panel.getByText(label('notifications.empty', '暂无新通知'))).toBeVisible();
    await expect(panel).toHaveCSS('background-color', 'rgb(38, 38, 38)');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(bell).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});

test('public notifications retain count, read action and light appearance', async ({ page, mockApi }) => {
    const items = [
        { id: 'fixture-notice', title: '资料目录已更新', count: 3, read: false },
        { id: 'fixture-read', title: '昨日的资料公告', read: true }
    ];
    let count = 107;
    mockApi.respond('GET', summaryPath, () => ({ json: { items, unreadCount: count } }));
    mockApi.respond('POST', readPath, () => { count = 0; return { json: {} }; });
    await visit(page, 'dashboard');
    const title = label('notifications.title', '通知');
    const bell = page.getByRole('button', { name: title, exact: true });
    await expect(bell).toHaveAccessibleDescription('99+');
    await bell.click();
    const panel = page.getByRole('dialog', { name: title, exact: true });
    await expect(panel).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(panel.getByRole('button', { name: /资料目录已更新/ })).toContainText('×3');
    await panel.getByRole('button', { name: label('notifications.markAllRead', '全部标记已读') }).click();
    await expect(page.getByText('99+', { exact: true })).toBeHidden();
    expect(mockApi.writes().map(({ method, path, body }) => ({ method, path, body })))
        .toEqual([{ method: 'POST', path: readPath, body: { eventIds: ['fixture-notice'] } }]);
});

test.describe('public route feedback', () => {
    test.use({ appPermissions: ['auth:self', 'openapi:read'] });

    test('public loading feedback respects reduced motion and disappears when the session check completes', async ({ page, mockApi }) => {
        let finish;
        const pending = new Promise(resolve => { finish = resolve; });
        mockApi.respond('GET', '/api/auth/validate', async () => {
            await pending;
            return { json: {
                expires_at: new Date(Date.now() + 3600000).toISOString(),
                user: { username: '示例用户' }, roles: [], permissions: ['auth:self', 'openapi:read']
            } };
        });
        const hint = page.getByRole('status', { name: label('common.loading', '加载中…') });
        try {
            await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
            await page.goto('/static/app/#/missing-page');
            await expect(hint).toBeVisible();
            expect(await hint.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
            const bounds = await hint.boundingBox();
            expect(bounds.y + bounds.height / 2).toBeCloseTo(page.viewportSize().height * 0.3, 0);
        } finally {
            finish();
        }
        await expect(page.getByRole('region', { name: label('common.pageNotFound', '页面不存在') })).toBeVisible();
        await expect(hint).toHaveCount(0);
    });

    test('public forbidden feedback keeps the protected page hidden and makes no asset request', async ({ page, mockApi }) => {
        await page.goto('/static/app/#/asset-library');
        await expect(page.getByRole('region', { name: label('common.forbidden', '当前账号没有访问该页面的权限') }))
            .toContainText('403');
        expect(mockApi.calls('GET', '/api/assets')).toEqual([]);
    });
});

test('desktop shared row highlight follows the safe navigation rows without changing their destinations', async ({ page, mockApi }) => {
    await visit(page, 'asset-library');
    const sidebar = page.getByRole('complementary');
    const current = sidebar.getByRole('menuitem', { name: label('nav.assetLibrary'), exact: true });
    const parent = sidebar.getByRole('menuitem', { name: label('nav.assets'), exact: true });
    await expect(current).toBeVisible();
    const fill = sidebar.locator('[data-slot="fluid-hover-highlight"]');
    async function moveTo(row) {
        await row.hover();
        await expect(fill).toBeVisible();
        await expect.poll(async () => {
            const [highlight, target] = await Promise.all([fill.boundingBox(), row.boundingBox()]);
            return highlight && target ? Math.abs(highlight.y - target.y) : Infinity;
        }).toBeLessThan(2);
    }
    await moveTo(current);
    await moveTo(parent);
    await page.mouse.move(500, 50);
    await expect(fill).toHaveCount(0);
    await expect(page).toHaveURL(/#\/asset-library$/);
    expect(mockApi.writes()).toEqual([]);
});

test('desktop icon rail retains its width and the asset submenu stays beside its trigger', async ({ page, mockApi }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await visit(page, 'asset-library');
    const sidebar = page.getByRole('complementary');
    await expect(sidebar).toHaveCSS('width', '224px');
    await sidebar.getByRole('button', { name: label('nav.collapse', '收起菜单') }).click();
    await expect(sidebar).toHaveCSS('width', '64px');
    await page.reload();
    await expect(sidebar).toHaveCSS('width', '64px');
    const parent = sidebar.getByRole('menuitem', { name: label('nav.assets'), exact: true });
    await parent.hover();
    const submenu = page.locator('.cs-nav-flyout').filter({
        has: page.getByRole('menuitem', { name: label('nav.assetOverview'), exact: true })
    });
    await expect(submenu).toBeVisible();
    await expect(submenu).toHaveCSS('background-color', 'rgb(38, 38, 38)');
    await expect.poll(async () => {
        const [trigger, panel] = await Promise.all([parent.boundingBox(), submenu.boundingBox()]);
        return trigger && panel && panel.x >= trigger.x + trigger.width
            && Math.abs(panel.y + panel.height / 2 - trigger.y - trigger.height / 2) <= 1;
    }).toBe(true);
    await submenu.getByRole('menuitem', { name: label('nav.assetOverview'), exact: true }).click();
    await expect(page).toHaveURL(/#\/asset-overview$/);
    expect(mockApi.writes()).toEqual([]);
});
