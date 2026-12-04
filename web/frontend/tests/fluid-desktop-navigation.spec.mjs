import { test, expect, visit, label } from "./fixtures.mjs";

const asset = label("nav.assets"), overview = label("nav.assetOverview"), library = label("nav.assetLibrary");

test('expanded asset group exposes its current page and keeps the existing route', async ({ page }) => {
    await visit(page, 'asset-overview');
    const side = page.getByRole('complementary');
    await expect.poll(async () => (await side.boundingBox()).width).toBe(224);
    const nav = side.getByRole('navigation');
    expect(await nav.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    for (const title of ['工作台', '安全作业', '能力中心', '平台管理']) {
        await expect(nav.getByRole('region', { name: title, exact: true })).toBeVisible();
    }
    const group = side.getByRole('button', { name: asset, exact: true });
    await expect(group).toHaveAttribute('aria-expanded', 'true', { timeout: 3000 });
    await expect(side.getByRole('button', { name: overview, exact: true })).toHaveAttribute('aria-current', 'page');
    await group.press('Enter');
    await expect(side.getByRole('button', { name: library, exact: true })).toBeHidden();
    await group.press('Space');
    await page.keyboard.press('Tab');
    await expect(side.getByRole('button', { name: overview, exact: true })).toBeFocused();
    await side.getByRole('button', { name: library, exact: true }).click();
    await expect(page).toHaveURL(/#\/asset-library$/);
    await expect(side.getByRole('button', { name: library, exact: true })).toHaveAttribute('aria-current', 'page');
});

test('64px rail remembers its width; hover previews without stealing focus and keyboard selects a page', async ({ page }) => {
    await visit(page, 'asset-overview');
    const side = page.getByRole('complementary');
    await side.getByRole('button', { name: label('nav.collapse', '收起菜单') }).click();
    await page.reload();
    await expect.poll(async () => (await side.boundingBox())?.width).toBe(64);
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const toggle = side.getByRole('button', { name: label('nav.expand', '展开菜单') });
    const group = side.getByRole('button', { name: asset, exact: true });
    await toggle.focus();
    await group.hover();
    const menu = page.getByRole('menu', { name: asset, exact: true });
    await expect(menu).toBeVisible({ timeout: 3000 });
    await expect(toggle).toBeFocused();
    await expect(menu).toHaveCSS('background-color', 'rgb(38, 38, 38)');
    const [rail, icon] = await Promise.all([side.boundingBox(), group.locator('svg').boundingBox()]);
    expect(Math.abs(rail.x + rail.width / 2 - icon.x - icon.width / 2)).toBeLessThanOrEqual(1);
    const row = name => menu.getByRole('menuitem', { name, exact: true });
    await expect(row(overview)).toHaveAttribute('aria-current', 'page');
    await expect.poll(async () => {
        const [g, m] = await Promise.all([group.boundingBox(), menu.boundingBox()]);
        return m && m.x >= g.x + g.width && Math.abs(g.y + g.height/2 - m.y - m.height/2) <= 1;
    }).toBe(true);
    await row(library).hover();
    await expect(menu).toBeVisible();
    await page.mouse.move(800, 100);
    await expect(menu).toBeHidden();
    await group.focus();
    await group.press('ArrowDown');
    await expect(row(overview)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(group).toBeFocused();
    await group.press('ArrowDown');
    await expect(row(overview)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(row(library)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/asset-library$/);
    await expect(menu).toBeHidden();
    await expect(group).toBeFocused();
});

test('one row highlight follows the pointer across the open asset group', async ({ page }) => {
    await visit(page, 'asset-overview');
    const side = page.getByRole('complementary');
    const fill = side.locator('[data-slot="fluid-hover-highlight"]');
    for (const name of [overview, asset]) {
        const row = side.getByRole('button', { name, exact: true });
        await row.hover();
        await expect(fill).toHaveCount(1, { timeout: 2500 });
        await expect.poll(async () => Math.abs((await fill.boundingBox()).y - (await row.boundingBox()).y)).toBeLessThan(2);
    }
    await page.mouse.move(700, 100);
    await expect(fill).toHaveCount(0);
});

test('long asset labels wrap and a popup that cannot center stays inside a short viewport', async ({ page }) => {
    const longLabel = '本地测试资产目录'.repeat(32);
    await page.route('**/static/i18n/zh-CN.json', async route => {
        const response = await route.fetch(), locale = await response.json();
        locale.nav.assetLibrary = longLabel;
        await route.fulfill({ json: locale });
    });
    await page.setViewportSize({ width: 920, height: 300 });
    await visit(page, 'asset-overview');
    const side = page.getByRole('complementary');
    await side.getByRole('button', { name: label('nav.collapse', '收起菜单') }).click();
    await expect(side).toHaveCSS('width', '64px');
    const group = side.getByRole('button', { name: asset, exact: true });
    await group.hover();
    const menu = page.getByRole('menu', { name: asset, exact: true });
    const row = menu.getByRole('menuitem', { name: longLabel });
    await expect(row).toBeVisible();
    await expect.poll(() => menu.evaluate(el => {
        const r = el.getBoundingClientRect();
        return r.top >= 7 && r.bottom <= innerHeight - 7 && r.right <= innerWidth && r.width <= 281;
    })).toBe(true);
    const box = await menu.boundingBox(), trigger = await group.boundingBox();
    expect(Math.abs(trigger.y + trigger.height / 2 - box.y - box.height / 2)).toBeGreaterThan(1);
    expect(await row.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await row.click();
    await expect(page).toHaveURL(/#\/asset-library$/);
});

test('phone keeps its existing drawer and asset navigation', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await visit(page, 'asset-overview');
    await expect(page.getByRole('complementary')).toHaveCount(0);
    await page.getByRole('button', { name: label('common.expandPanel', '展开面板') }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByRole('menuitem', { name: library, exact: true })).toBeVisible();
    await drawer.getByRole('menuitem', { name: library, exact: true }).click();
    await expect(page).toHaveURL(/#\/asset-library$/);
    await expect(drawer).toBeHidden();
});

test.describe('knowledge reader', () => {
    test.use({ appPermissions: ['auth:self', 'knowledge:read'] });
    test('asset group stays hidden in both desktop widths', async ({ page }) => {
        await visit(page, 'knowledge-retrieval-logs');
        const side = page.getByRole('complementary');
        const assets = side.getByRole('button', { name: asset, exact: true });
        await expect(side.getByRole('button', { name: label('nav.knowledgeRetrievalLogs'), exact: true }))
            .toHaveAttribute('aria-current', 'page');
        await expect(assets).toHaveCount(0);
        await side.getByRole('button', { name: label('nav.collapse', '收起菜单') }).click();
        await expect(side).toHaveCSS('width', '64px');
        await expect(assets).toHaveCount(0);
    });
});
