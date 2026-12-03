import { expect, test, visit } from './fixtures.mjs';

const role = { id: 'library-catalog', name: '图书目录资料组', description: '整理图书馆馆藏', scope: 'own', permissions: [] };
const reads = ['/api/auth/validate', '/api/notifications/summary', '/api/rbac/roles',
    '/api/rbac/users', '/api/rbac/resource-assignments', '/api/rbac/metadata'];

test.use({ appPermissions: ['auth:self', 'rbac:read', 'rbac:write'] });

for (const width of [1440, 390]) {
    test('role text fields retain IDs, keyboard, local validation and draft cancellation at ' + width, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.addInitScript(() => {
            window.roleNameValidationRejections = [];
            window.addEventListener('unhandledrejection', event => {
                // The existing save callback rejects outside its try block when Semi finds an empty name.
                // The exact validation object is expected here; other browser errors still fail the test.
                const reason = event.reason;
                if (reason && Object.keys(reason).length === 1 &&
                    JSON.stringify(reason.name)?.includes('请输入角色名称')) {
                    window.roleNameValidationRejections.push(reason);
                    event.preventDefault();
                }
            });
        });
        await page.route('**/*', route => {
            const request = route.request();
            if (request.method() === 'GET') return route.fallback();
            mockApi.unexpected.push('Blocked non-GET: ' + request.method() + ' ' + request.url());
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', '/api/rbac/metadata', { json: { permissions: {}, scopes: ['own'] } });
        mockApi.respond('GET', '/api/rbac/roles', { json: { roles: [role] } });
        mockApi.respond('GET', '/api/rbac/users', { json: { users: [] } });
        const main = await visit(page, 'platform-rbac');
        const row = main.getByRole('row').filter({ hasText: role.name });
        const modes = [
            [main.getByRole('button', { name: /新建角色$/ }), '新建角色', '', ''],
            [row.getByRole('button', { name: /编辑$/ }), '编辑角色', role.name, role.description]
        ];
        const controls = [];
        for (const [trigger, title, initialName, initialDescription] of modes) {
            await trigger.press('Enter');
            const dialog = page.getByRole('dialog', { name: title, exact: true });
            const name = dialog.getByRole('textbox', { name: /角色名称/ });
            const description = dialog.getByRole('textbox', { name: '描述', exact: true });
            await expect(name).toHaveAttribute('id', 'name');
            await expect(description).toHaveAttribute('id', 'description');
            await expect(name).toHaveValue(initialName);
            await expect(description).toHaveValue(initialDescription);
            await name.focus();
            await page.keyboard.press('Tab');
            await expect(description).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(name).toBeFocused();
            await name.fill('');
            await description.fill('未保存的书目说明');
            await dialog.getByRole('button', { name: '确定', exact: true }).press('Enter');
            const error = dialog.getByText('请输入角色名称', { exact: true });
            await expect(error).toBeVisible();
            await expect(name).toBeEmpty();
            await expect(description).toHaveValue('未保存的书目说明');
            await name.fill('馆藏草稿');
            await name.press('End');
            await page.keyboard.type(' A');
            await expect(name).toHaveValue('馆藏草稿 A');
            const observed = await Promise.all([name, description].map(field => field.getAttribute('data-slot')));
            controls.push(...observed);
            await dialog.getByRole('button', { name: '取消', exact: true }).press('Enter');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
            await trigger.press('Enter');
            await expect(name).toHaveValue(initialName);
            await expect(description).toHaveValue(initialDescription);
            await expect(error).toHaveCount(0);
            await page.keyboard.press('Escape');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
        }
        await expect(row.getByText(role.description, { exact: true })).toBeVisible();
        expect(mockApi.requests.every(r => r.method === 'GET' && reads.includes(r.path))).toBe(true);
        expect(await page.evaluate(() => window.roleNameValidationRejections)).toHaveLength(2);
        expect(controls).toEqual(['input', 'input', 'input', 'input']);
    });
}
