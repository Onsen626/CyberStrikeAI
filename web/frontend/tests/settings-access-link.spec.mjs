import { expect, label, test, visit } from './fixtures.mjs';

const endpoints = ['metadata', 'roles', 'users', 'resource-assignments'].map(name => '/api/rbac/' + name);
const accessLink = page => page.getByRole('main').getByRole('link', { name: '访问权限', exact: true });
const newRole = page => page.getByRole('button', { name: /新建角色$/ });
const rbacReads = mock => mock.requests.filter(r => r.path.startsWith('/api/rbac/'));

for (const write of [false, true]) test.describe(write ? 'manager' : 'reader', () => {
    test.use({ appPermissions: ['auth:self', 'rbac:read', ...(write ? ['rbac:write'] : [])] });

    test('existing platform page keeps its own read and write controls', async ({ page, mockApi }) => {
        const main = await visit(page, 'platform-rbac');
        await expect(main.getByRole('tab', { name: /^角色权限/ })).toBeVisible();
        await expect(newRole(page)).toHaveCount(write ? 1 : 0);
        expect(new Set(rbacReads(mockApi).map(r => r.path))).toEqual(new Set(endpoints));
        expect(mockApi.writes()).toEqual([]);
    });

    test('settings link opens the original page using the keyboard', async ({ page, mockApi }, info) => {
        const main = await visit(page, 'settings?section=audit&source=bookmark');
        await expect(page).toHaveURL(/section=basic&source=bookmark$/);
        await expect(main.getByRole('alert')).toContainText('config:read');
        const link = accessLink(page);
        await expect(link).toHaveAttribute('href', /#\/platform-rbac$/, { timeout: 2200 });
        const tab = main.getByRole('tab', { selected: true });
        await tab.focus();
        await page.keyboard.press('Shift+Tab');
        await expect(link).toBeFocused();
        expect(rbacReads(mockApi)).toEqual([]);
        await page.screenshot({ path: info.outputPath('access-link-focus.png') });
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/#\/platform-rbac$/);
        await expect(main.getByRole('tab', { name: /^角色权限/ })).toBeVisible();
        await expect(main.getByRole('heading', { name: label('settings.title'), exact: true })).toHaveCount(0);
        await expect(newRole(page)).toHaveCount(write ? 1 : 0);
        await page.goBack();
        await expect(page).toHaveURL(/section=basic&source=bookmark$/);
        expect(mockApi.writes()).toEqual([]);
    });
});

test.describe('config reader without rbac:read', () => {
    test.use({ appPermissions: ['auth:self', 'config:read'] });
    test('settings omits the link and direct RBAC reads retain their API denials', async ({ page, context, mockApi }) => {
        const main = await visit(page, 'settings?section=tool-guard');
        await expect(main.getByRole('tabpanel', { name: label('nav.toolGuard') })).toBeVisible();
        await expect(accessLink(page)).toHaveCount(0);
        expect(rbacReads(mockApi)).toEqual([]);
        for (const path of endpoints) mockApi.respond('GET', path, { status: 403, json: { error: '权限不足', permission: 'rbac:read' } });
        const bookmark = await context.newPage();
        const platform = await visit(bookmark, 'platform-rbac');
        await expect(platform.getByRole('alert').filter({ hasText: '权限不足' }).first()).toBeVisible();
        await expect(newRole(bookmark)).toHaveCount(0);
        await expect.poll(() => new Set(rbacReads(mockApi).filter(r => r.status === 403).map(r => r.path)).size).toBe(4);
        expect(mockApi.writes()).toEqual([]);
    });
});

test('long desktop content scrolls while the settings directory stays visible', async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 580 });
    const main = await visit(page, 'settings?section=basic');
    const directory = main.getByRole('tablist');
    await expect(directory).toBeInViewport({ ratio: 1 });
    const before = await main.evaluate(el => el.scrollTop);
    const panel = main.getByRole('tabpanel');
    const box = await panel.boundingBox();
    await page.mouse.move(box.x + 20, box.y + 50);
    await page.mouse.wheel(0, 500);
    await expect.poll(() => main.evaluate(el => el.scrollTop)).toBeGreaterThan(before + 300);
    await expect(directory).toBeInViewport({ ratio: 1 });
    await info.attach('scroll-position', { contentType: 'application/json', body: JSON.stringify({
        before, after: await main.evaluate(el => el.scrollTop), directory: await directory.boundingBox()
    }) });
    await page.screenshot({ path: info.outputPath('desktop-scrolled.png') });
});
