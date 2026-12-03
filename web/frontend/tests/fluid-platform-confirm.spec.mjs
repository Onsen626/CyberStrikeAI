import { expect, test, visit } from './fixtures.mjs';

const records = [
    { tab: '角色权限', row: '书目编目员', title: '删除角色「书目编目员」？' },
    { tab: '平台用户', row: 'library-reader', title: '删除用户「library-reader」？' },
    { tab: '资源授权', row: '图书目录', title: '删除该资源授权？', description: 'project reading-catalog' }
];

for (const width of [390, 1440]) for (const writable of [false, true]) {
    test.describe(width + (writable ? ' library administrator' : ' library reader'), () => {
        test.use({ viewport: { width, height: 900 }, appPermissions: ['auth:self', 'rbac:read', ...(writable ? ['rbac:write'] : [])] });

        test('platform record confirmations respect visibility and cancel without writes', async ({ page, mockApi }) => {
            const attemptedWrites = [];
            await page.route('**/*', route => {
                const req = route.request();
                if (req.method() === 'GET') return route.fallback();
                attemptedWrites.push(req.method() + ' ' + new URL(req.url()).pathname);
                return route.abort('blockedbyclient');
            });
            mockApi.respond('GET', '/api/rbac/roles', { json: { roles: [
                { id: 'cataloger', name: '书目编目员', description: '整理图书目录', scope: 'library', permissions: [] },
                { id: 'builtin-reader', name: '内置阅读者', is_system: true, permissions: [] }
            ] } });
            mockApi.respond('GET', '/api/rbac/users', { json: { users: [
                { id: 'reader', username: 'library-reader', display_name: '图书馆读者', roles: ['cataloger', 'unlisted-role'] },
                { id: 'archived-reader', username: 'retired-reader', enabled: false, roles: [] }
            ] } });
            mockApi.respond('GET', '/api/rbac/resource-assignments', { json: { assignments: [
                { id: 'catalog-entry', userId: 'reader', resourceType: 'project', resourceId: 'reading-catalog', resourceLabel: '图书目录' }
            ] } });
            mockApi.respond('GET', '/api/rbac/resources', { json: { resources: [] } });
            const main = await visit(page, 'platform-rbac');
            for (const { tab, row, title, description } of records) {
                await main.getByRole('tab', { name: new RegExp('^' + tab) }).click();
                const table = main.getByRole('table', { name: tab, exact: true });
                const record = table.getByRole('row').filter({ hasText: row });
                await expect(record).toBeVisible();
                const createName = { '角色权限': '新建角色', '平台用户': '新建用户', '资源授权': '新增资源授权' }[tab];
                const create = main.getByRole('button', { name: new RegExp(createName + '$') });
                const closeDrawer = async (trigger, name) => {
                    await trigger.press('Enter');
                    const drawer = page.getByRole('dialog', { name, exact: true });
                    await expect(drawer).toBeVisible();
                    await drawer.getByRole('button', { name: '取消', exact: true }).press('Enter');
                    await expect(drawer).toBeHidden();
                    await expect(trigger).toBeFocused();
                };
                if (width === 390) expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
                if (tab !== '资源授权') {
                    const badge = record.locator('.rbac-record-badge').filter({ hasText: tab === '角色权限' ? 'library' : '启用' });
                    await expect(badge).toHaveCSS('height', '20px');
                    await expect(badge).toHaveCSS('font-size', '12px');
                    await expect(record.locator('.rbac-record-description')).toHaveCSS('line-height', '20px');
                    await expect(record.getByText(tab === '角色权限' ? '整理图书目录' : '图书馆读者', { exact: true })).toBeVisible();
                    await expect(record.getByText(tab === '角色权限' ? 'library' : '启用', { exact: true })).toBeVisible();
                }
                if (tab === '平台用户') {
                    await expect(record.getByText('书目编目员', { exact: true })).toBeVisible();
                    await expect(record.getByText('unlisted-role', { exact: true })).toBeVisible();
                    const disabled = table.getByRole('row').filter({ hasText: 'retired-reader' });
                    await expect(disabled.getByText('停用', { exact: true })).toBeVisible();
                    await expect(disabled.getByText('—', { exact: true }).first()).toBeVisible();
                }
                if (tab === '角色权限') {
                    const builtin = table.getByRole('row').filter({ hasText: '内置阅读者' });
                    await expect(builtin).toBeVisible();
                    await expect(builtin.getByRole('button')).toHaveCount(0);
                }
                if (!writable) {
                    await expect(create).toHaveCount(0);
                    await expect(record.getByRole('button')).toHaveCount(0);
                    continue;
                }
                await expect(create).toHaveCSS('width', tab === '资源授权' ? '132px' : '104px');
                await expect(create).toHaveCSS('height', '32px');
                await closeDrawer(create, createName);
                if (tab !== '资源授权') {
                    const edit = record.getByRole('button', { name: /编辑$/ });
                    await expect(edit).toHaveCSS('width', '76px');
                    await expect(edit).toHaveCSS('height', '24px');
                    await closeDrawer(edit, tab === '角色权限' ? '编辑角色' : '编辑用户');
                }
                const trigger = record.getByRole('button', { name: 'delete', exact: true });
                await expect(trigger).toHaveCSS('width', '24px');
                await expect(trigger).toHaveCSS('height', '24px');
                await expect(trigger.locator('svg')).toHaveCSS('width', '16px');
                await trigger.press('Enter');
                const dialog = page.getByRole('dialog', { name: title, exact: true });
                await expect(dialog).toBeVisible();
                await expect(dialog).toHaveClass(/cs-fluid-confirm/);
                if (description) await expect(dialog).toHaveAccessibleDescription(description);
                await expect(dialog.getByRole('button', { name: '确定', exact: true })).toBeVisible();
                await dialog.getByRole('button', { name: '取消', exact: true }).press('Enter');
                await expect(dialog).toBeHidden();
                await expect(trigger).toBeFocused();
                await expect(record).toBeVisible();
            }
            expect(attemptedWrites).toEqual([]);
            expect(mockApi.writes()).toEqual([]);
        });
    });
}
