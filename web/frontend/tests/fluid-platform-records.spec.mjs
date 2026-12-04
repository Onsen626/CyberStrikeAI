import { expect, test, visit, paginationLabel } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'rbac:read'] });

test('platform summaries give each read-only table a name and retain loaded records on paging', async ({ page, mockApi }) => {
    const roles = Array.from({ length: 35 }, (_, i) => ({
        id: 'role-' + (i + 1), name: '阅读角色 ' + (i + 1), description: '查看目录', permissions: []
    }));
    mockApi.respond('GET', '/api/rbac/roles', { json: { roles } });
    mockApi.respond('GET', '/api/rbac/users', { json: { users: [
        { id: 'viewer', username: 'library-viewer', display_name: '图书馆查看者', roles: [roles[0].id] }
    ] } });
    mockApi.respond('GET', '/api/rbac/resource-assignments', { json: { assignments: [
        { id: 'entry', userId: 'viewer', resourceType: 'project', resourceLabel: '阅览室', resourceId: 'library-project' }
    ] } });
    const main = await visit(page, 'platform-rbac');
    const roleList = main.getByRole('table', { name: '角色权限', exact: true });
    await expect(roleList.getByText('阅读角色 1', { exact: true })).toBeVisible();
    const roleReads = mockApi.calls('GET', '/api/rbac/roles').length;
    await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
    await expect(roleList.getByText('阅读角色 21', { exact: true })).toBeVisible();
    await expect(roleList.getByText('阅读角色 35', { exact: true })).toBeVisible();
    await expect(roleList.getByText('阅读角色 1', { exact: true })).toHaveCount(0);
    expect(mockApi.calls('GET', '/api/rbac/roles')).toHaveLength(roleReads);

    await main.getByRole('tab', { name: /^平台用户/ }).click();
    await expect(main.getByRole('table', { name: '平台用户', exact: true }).getByText('library-viewer')).toBeVisible();
    await main.getByRole('tab', { name: /^资源授权/ }).click();
    await expect(main.getByRole('table', { name: '资源授权', exact: true }).getByText('阅览室')).toBeVisible();
    await expect(main.getByRole('button', { name: '新增资源授权', exact: true })).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
});
