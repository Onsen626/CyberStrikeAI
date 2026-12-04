import { fileURLToPath } from 'node:url';
import { ORIGIN, expect, test, visit } from './fixtures.mjs';

// Local fixture identity only. Nothing in these tests selects an option or submits a form.
test.use({ appPermissions: ['auth:self', 'rbac:read', 'rbac:write'] });

test.beforeEach(async ({ page, mockApi }, testInfo) => {
    // mockApi owns all API traffic and seeds its fixed virtual origin. Under the
    // standalone config only static GET assets are read from the isolated server.
    if (testInfo.project.metadata.libraryStaticServer) {
        await page.route(ORIGIN + '/static/app/**', async route => {
            const req = route.request(), pathname = new URL(req.url()).pathname;
            if (req.method() !== 'GET' || !['document', 'script', 'stylesheet', 'font', 'image', 'manifest', 'other'].includes(req.resourceType()))
                return route.fallback();
            const response = await route.fetch({ url: 'http://127.0.0.1:5231' + pathname, maxRedirects: 0 });
            expect(response.status(), pathname).toBe(200);
            await route.fulfill({ response });
        });
        await page.route(/^http:\/\/127\.0\.0\.1:5199\/static\/(logo\.png|penny-wordmark\.png|penny-mark\.png|favicon\.ico|site\.webmanifest)$/, route => {
            if (route.request().method() !== 'GET') return route.fallback();
            return route.fulfill({ path: fileURLToPath(new URL('../..' + new URL(route.request().url()).pathname, import.meta.url)) });
        });
    }
    mockApi.respond('GET', '/api/rbac/metadata', { json: { scopes: ['馆藏目录'], permissions: {} } });
    mockApi.respond('GET', '/api/rbac/roles', { json: { roles: [{ id: 'reader', name: '阅览室读者', permissions: [] }] } });
    mockApi.respond('GET', '/api/rbac/users', { json: { users: [{ id: 'librarian', username: 'library-fixture', display_name: '馆员示例', roles: [] }] } });
    mockApi.respond('GET', '/api/rbac/resources', { json: { resources: [{ id: 'book', label: '图书馆藏书' }], total: 1 } });
    mockApi.respond('GET', '/api/rbac/resource-assignments', { json: { assignments: [] } });
});

const forms = [
    ['角色权限', '新建角色', [['数据范围', '馆藏目录']]],
    ['平台用户', '新建用户', [['角色', '阅览室读者']]],
    ['资源授权', '新增资源授权', [['用户', '馆员示例'], ['资源类型', '项目'], ['选择资源', '图书馆藏书']]]
];

for (const [tab, title, fields] of forms) for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme} 完整页面：${title}显示原菜单并返回入口`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        const main = await visit(page, 'platform-rbac');
        await main.getByRole('tab', { name: new RegExp('^' + tab) }).click();
        const trigger = main.getByRole('button', { name: new RegExp(title + '$') });
        await trigger.click();
        const dialog = page.getByRole('dialog', { name: title, exact: true });
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveClass(/\bcs-fluid-drawer\b/);
        for (const [label, text] of fields) {
            // Semi renders some Form.Select labels on the surrounding field.
            const field = dialog.locator('.semi-form-field')
                .filter({ has: page.locator('label').getByText(label, { exact: true }) })
                .getByRole('combobox');
            await field.click();
            await expect(dialog.getByRole('listbox').getByRole('option').filter({ hasText: text })).toBeVisible();
            await dialog.getByRole('heading', { name: title, exact: true }).click();
            await expect(dialog.getByRole('listbox')).toBeHidden();
            // Keep the established Escape behavior; no option is committed.
            await field.click();
            await expect(dialog.getByRole('listbox')).toBeVisible();
            await page.keyboard.press('ArrowDown');
            await expect.poll(() => field.evaluate(el => {
                const option = document.getElementById(el.getAttribute('aria-activedescendant'));
                return Boolean(option && el.closest('[role="dialog"]').contains(option)
                    && option.getAttribute('role') === 'option');
            })).toBe(true);
            expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
            await page.keyboard.press('Escape');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
            await trigger.press('Enter');
            await expect(dialog).toBeVisible();
        }
        await dialog.getByRole('button', { name: '取消', exact: true }).click();
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
        expect(mockApi.requests.every(request => request.method === 'GET')).toBe(true);
    });
}
