import { expect, test, visit } from './fixtures.mjs';

const records = [
    { tab: '角色权限', row: '书目编目员', title: '删除角色「书目编目员」？' },
    { tab: '平台用户', row: 'library-reader', title: '删除用户「library-reader」？' },
    { tab: '资源授权', row: '图书目录', title: '删除该资源授权？', description: 'project reading-catalog' }
];

for (const writable of [false, true]) {
    test.describe(writable ? 'library administrator' : 'library reader', () => {
        test.use({ appPermissions: ['auth:self', 'rbac:read', ...(writable ? ['rbac:write'] : [])] });

        test('platform record confirmations respect visibility and cancel without writes', async ({ page, mockApi }) => {
            const attemptedWrites = [];
            await page.route('**/*', route => {
                const req = route.request();
                if (req.method() === 'GET') return route.fallback();
                attemptedWrites.push(req.method() + ' ' + new URL(req.url()).pathname);
                return route.abort('blockedbyclient');
            });
            mockApi.respond('GET', '/api/rbac/roles', { json: { roles: [
                { id: 'cataloger', name: '书目编目员', permissions: [] },
                { id: 'builtin-reader', name: '内置阅读者', is_system: true, permissions: [] }
            ] } });
            mockApi.respond('GET', '/api/rbac/users', { json: { users: [
                { id: 'reader', username: 'library-reader', display_name: '图书馆读者', roles: ['cataloger'] }
            ] } });
            mockApi.respond('GET', '/api/rbac/resource-assignments', { json: { assignments: [
                { id: 'catalog-entry', userId: 'reader', resourceType: 'project', resourceId: 'reading-catalog', resourceLabel: '图书目录' }
            ] } });
            const main = await visit(page, 'platform-rbac');
            for (const { tab, row, title, description } of records) {
                await main.getByRole('tab', { name: new RegExp('^' + tab) }).click();
                const table = main.getByRole('table', { name: tab, exact: true });
                const record = table.getByRole('row').filter({ hasText: row });
                await expect(record).toBeVisible();
                if (tab === '角色权限') {
                    const builtin = table.getByRole('row').filter({ hasText: '内置阅读者' });
                    await expect(builtin).toBeVisible();
                    await expect(builtin.getByRole('button')).toHaveCount(0);
                }
                if (!writable) {
                    await expect(record.getByRole('button')).toHaveCount(0);
                    continue;
                }
                const trigger = record.getByRole('button', { name: 'delete', exact: true });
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
