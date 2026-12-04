import { expect, test, visit } from './fixtures.mjs';

const librarian = { id: 'book-catalog-clerk', username: 'fixture-catalog-clerk', display_name: '河岸图书馆馆员', roles: [] };
const reads = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/rbac/metadata', '/api/rbac/roles',
    '/api/rbac/users', '/api/rbac/resource-assignments']);
const edit = row => row.getByRole('button', { name: /编辑$/ });

async function openDirectory(page, mockApi) {
    await page.route('**/*', route => {
        const request = route.request(), path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && (!path.startsWith('/api/') || reads.has(path))) return route.fallback();
        mockApi.unexpected.push('Blocked ' + request.method() + ' ' + path);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/rbac/metadata', { json: { permissions: {} } });
    mockApi.respond('GET', '/api/rbac/roles', { json: { roles: [] } });
    mockApi.respond('GET', '/api/rbac/users', { json: { users: [librarian] } });
    mockApi.respond('GET', '/api/rbac/resource-assignments', { json: { assignments: [] } });
    const main = await visit(page, 'platform-rbac');
    await main.getByRole('tab', { name: /平台用户/ }).click();
    const row = main.getByRole('table', { name: '平台用户' }).getByRole('row').filter({ hasText: librarian.username });
    await expect(row.getByText(librarian.display_name, { exact: true })).toBeVisible();
    return row;
}

test.afterEach(async ({ mockApi }) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.every(r => r.method === 'GET' && reads.has(r.path))).toBe(true);
});

test.describe('editable display name', () => {
    test.use({ appPermissions: ['auth:self', 'rbac:read', 'rbac:write'] });
    for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
        test(width + ' ' + theme + ': username stays disabled and cancellation discards the display-name draft', async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme: theme });
            const row = await openDirectory(page, mockApi);
            const trigger = edit(row);
            await trigger.press('Enter');
            const dialog = page.getByRole('dialog', { name: '编辑用户', exact: true });
            const username = dialog.getByRole('textbox', { name: /用户名/ });
            const displayName = dialog.getByRole('textbox', { name: '显示名称', exact: true });
            const close = dialog.getByRole('button', { name: '关闭', exact: true });
            const cancel = dialog.getByRole('button', { name: '取消', exact: true });
            await expect(dialog).toBeFocused();
            await expect(username).toHaveAttribute('id', 'username');
            await expect(displayName).toHaveAttribute('id', 'display_name');
            await expect(dialog.locator('label[for=username]')).toContainText('用户名');
            const requiredMark = dialog.locator('label[for=username] .semi-form-field-label-text');
            await expect.poll(() => requiredMark.evaluate(el => getComputedStyle(el, '::after').content)).toBe('"*"');
            await expect(dialog.locator('label[for=display_name]')).toHaveText('显示名称');
            await expect(username).toBeDisabled();
            await expect(username).toHaveValue(librarian.username);
            await expect(displayName).toHaveValue(librarian.display_name);
            const layout = await Promise.all([username, displayName].map(locator => locator.evaluate(el => {
                const field = el.closest('.semi-form-field').getBoundingClientRect();
                const control = (el.closest('.semi-input-wrapper') || el).getBoundingClientRect();
                return [field.width, control.x - field.x, control.y - field.y, control.width, control.height].map(Math.round);
            })));
            const fieldWidth = width === 1440 ? 572 : 342;
            const expectedBox = [fieldWidth, 0, 36, fieldWidth, 32];
            expect(layout).toEqual([expectedBox, expectedBox]);
            await expect(username).toHaveAttribute('data-slot', 'input');
            await expect(displayName).toHaveAttribute('data-slot', 'input');
            await page.keyboard.press('Tab');
            await expect(close).toBeFocused();
            await page.keyboard.press('Tab');
            await expect(displayName).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(close).toBeFocused();
            await displayName.fill('');
            await expect(displayName).toHaveValue('');
            await page.keyboard.insertText('未保存的馆员称呼');
            await expect(displayName).toHaveValue('未保存的馆员称呼');
            await expect(username).toHaveValue(librarian.username);
            await cancel.press('Enter');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
            await expect(row.getByText(librarian.display_name, { exact: true })).toBeVisible();
            await trigger.press('Enter');
            await expect(displayName).toHaveValue(librarian.display_name);
            await expect(username).toBeDisabled();
            await expect(username).toHaveValue(librarian.username);
            await page.keyboard.press('Escape');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
        });
    }
});

test.describe('read-only directory', () => {
    test.use({ appPermissions: ['auth:self', 'rbac:read'] });
    test('shows the catalog librarian without an edit entry', async ({ page, mockApi }) => {
        const row = await openDirectory(page, mockApi);
        await expect(edit(row)).toHaveCount(0);
        await expect(page.getByRole('dialog')).toHaveCount(0);
    });
});
