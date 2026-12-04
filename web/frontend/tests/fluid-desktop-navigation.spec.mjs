import { test, expect, visit, label } from "./fixtures.mjs";

const asset = label("nav.assets"), overview = label("nav.assetOverview"), library = label("nav.assetLibrary");
const mcp = "MCP", management = label("nav.mcpManagement");

test('tasks is a first-level item and related pages keep their direct links', async ({ page }) => {
    await visit(page, 'asset-library');
    const side = page.getByRole('complementary');
    await expect(side).toHaveCSS('width', '224px');
    const nav = side.getByRole('navigation');
    expect(await nav.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    const workspace = nav.getByRole('region', { name: '工作台', exact: true });
    const item = workspace.getByRole('button', { name: label("nav.deepAssessments"), exact: true });
    await expect(item.locator('svg')).toHaveCount(1, { timeout: 1500 });
    expect(await item.getAttribute('aria-expanded')).toBeNull();
    for (const name of [overview, asset, library, label('nav.infoCollect')]) {
        await expect(nav.getByRole('button', { name, exact: true })).toHaveCount(0);
    }
    await item.press('Enter');
    await expect(page).toHaveURL(/#\/deep-assessments$/);
    await expect(item).toHaveAttribute('aria-current', 'page');
    await expect(item).toHaveCSS('box-shadow', /0px 0px 0px 1px.*0px 4px 16px 0px/);
    const info = await visit(page, 'info-collect');
    await expect(info.getByRole('heading', { name: label('nav.infoCollect'), exact: true })).toBeVisible();
});

test('64px rail remembers its width; hover previews without stealing focus and keyboard selects a page', async ({ page }) => {
    await visit(page, 'mcp-management');
    const side = page.getByRole('complementary');
    await side.getByRole('button', { name: label('nav.collapse', '收起菜单') }).click();
    await page.reload();
    await expect.poll(async () => (await side.boundingBox())?.width).toBe(64);
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const toggle = side.getByRole('button', { name: label('nav.expand', '展开菜单') });
    const group = side.getByRole('button', { name: mcp, exact: true });
    await toggle.focus();
    await expect(group).toHaveCSS('box-shadow', /0px 0px 0px 1px.*0px 4px 16px 0px/);
    await group.hover();
    const menu = page.getByRole('menu', { name: mcp, exact: true });
    await expect(menu).toBeVisible({ timeout: 3000 });
    await expect(toggle).toBeFocused();
    await expect(menu).toHaveCSS('background-color', 'rgb(26, 26, 36)');
    const [rail, icon] = await Promise.all([side.boundingBox(), group.locator('svg').boundingBox()]);
    expect(Math.abs(rail.x + rail.width / 2 - icon.x - icon.width / 2)).toBeLessThanOrEqual(1);
    const row = name => menu.getByRole('menuitem', { name, exact: true });
    await expect(row(management)).toHaveAttribute('aria-current', 'page');
    await expect.poll(async () => {
        const [g, m] = await Promise.all([group.boundingBox(), menu.boundingBox()]);
        return m && m.x >= g.x + g.width && Math.abs(g.y + g.height/2 - m.y - m.height/2) <= 1;
    }).toBe(true);
    await row(management).hover();
    await expect(menu).toBeVisible();
    await page.mouse.move(800, 100);
    await expect(menu).toBeHidden();
    await group.focus();
    await group.press('ArrowDown');
    await expect(row(management)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(group).toBeFocused();
    await group.press('ArrowDown');
    await expect(row(management)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(row(management)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/mcp-management$/);
    await expect(menu).toBeHidden();
    await expect(group).toBeFocused();
});

test('one row highlight follows the pointer across the task and vulnerability entries', async ({ page }) => {
    await visit(page, 'asset-overview');
    const side = page.getByRole('complementary');
    const fill = side.locator('[data-slot="fluid-hover-highlight"]');
    for (const name of [label('nav.deepAssessments'), label('nav.vulnerabilities')]) {
        const row = side.getByRole('button', { name, exact: true });
        await row.hover();
        await expect(fill).toHaveCount(1, { timeout: 2500 });
        await expect.poll(async () => Math.abs((await fill.boundingBox()).y - (await row.boundingBox()).y)).toBeLessThan(2);
    }
    await page.mouse.move(700, 100);
    await expect(fill).toHaveCount(0);
});

test('long submenu labels wrap and a popup that cannot center stays inside a short viewport', async ({ page }) => {
    const longLabel = '本地测试服务管理'.repeat(32);
    await page.route('**/static/i18n/zh-CN.json', async route => {
        const response = await route.fetch(), locale = await response.json();
        locale.nav.mcpManagement = longLabel;
        await route.fulfill({ json: locale });
    });
    await page.setViewportSize({ width: 920, height: 300 });
    await visit(page, 'mcp-management');
    const side = page.getByRole('complementary');
    await side.getByRole('button', { name: label('nav.collapse', '收起菜单') }).click();
    await expect(side).toHaveCSS('width', '64px');
    const group = side.getByRole('button', { name: mcp, exact: true });
    await group.hover();
    const menu = page.getByRole('menu', { name: mcp, exact: true });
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
    await expect(page).toHaveURL(/#\/mcp-management$/);
});

test('phone keeps its existing drawer and opens tasks directly', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await visit(page, 'asset-library');
    await expect(page.getByRole('complementary')).toHaveCount(0);
    await page.getByRole('button', { name: label('common.expandPanel', '展开面板'), exact: true }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByRole('button', { name: label("nav.deepAssessments"), exact: true })).toBeVisible();
    await drawer.getByRole('button', { name: label('nav.deepAssessments'), exact: true }).click();
    await expect(page).toHaveURL(/#\/deep-assessments$/);
    await expect(drawer).toBeHidden();
});

test.describe('knowledge reader', () => {
    test.use({ appPermissions: ['auth:self', 'knowledge:read'] });
    test('asset overview retains its permissions in both desktop widths', async ({ page }) => {
        const main = await visit(page, 'knowledge-retrieval-logs');
        await expect(main.getByRole('heading', { name: /检索历史/ })).toBeVisible();
        const side = page.getByRole('complementary');
        const assets = side.getByRole('button', { name: overview, exact: true });
        await expect(side.getByRole('button', { name: label('nav.knowledgeRetrievalLogs'), exact: true }))
            .toHaveCount(0);
        await expect(assets).toHaveCount(0);
        await side.getByRole('button', { name: label('nav.collapse', '收起菜单') }).click();
        await expect(side).toHaveCSS('width', '64px');
        await expect(assets).toHaveCount(0);
        await page.goto('/static/app/#/asset-overview');
        await expect(page.getByRole('region', { name: label('common.forbidden', '当前账号没有访问该页面的权限'), exact: true })).toContainText('403');
    });
});

const hiddenLabels = [
    label("nav.platformRbac", "平台权限"), label("apiDocs.title", "API 文档"),
    label("nav.roles", "角色"), label("nav.knowledge", "知识"), label("nav.chatFiles", "文件管理"),
    label("nav.c2", "C2"), label("nav.webshell", "WebShell管理"), label("nav.projects", "项目管理"),
    asset, library, label("nav.infoCollect"),
    label("nav.skills", "技能"), label("nav.agents", "智能体")
];

test("selected sections are absent in expanded, collapsed and mobile navigation", async ({ page }) => {
    await visit(page, "chat");
    const nav = page.locator(".dn-navigation");
    const item = name => nav.getByRole("button", { name, exact: true });
    const check = async () => {
        await expect(item("Chat")).toHaveAttribute("aria-current", "page");
        await expect(item(label("nav.settings", "系统设置"))).toHaveCount(0);
        await expect(item(overview)).toHaveCount(0);
        await expect(item(mcp)).toBeVisible();
        for (const name of hiddenLabels) await expect(item(name)).toHaveCount(0, { timeout: 1500 });
    };
    await check();
    await page.getByRole("button", { name: label("nav.collapse", "收起菜单"), exact: true }).click();
    await check();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: label("common.expandPanel", "展开面板"), exact: true }).click();
    await check();
});
