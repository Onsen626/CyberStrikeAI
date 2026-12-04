import { test, expect, visit } from './fixtures.mjs';

const groups = ['图书借阅组', '古籍修复组', '地方志典藏与资料编目组', '馆际资料交换与数字保存组'];
const lists = ['角色权限', '平台用户', '资源授权'];
const reads = ['roles', 'users', 'resource-assignments', 'metadata'];
const entries = ['新建角色', '新建用户', '新增资源授权'];
async function catalog(page, mockApi) {
    await page.route('**/*', route => {
        if (route.request().method() === 'GET') return route.fallback();
        mockApi.unexpected.push(route.request().method());
        return route.abort();
    });
    const responses = [
        { roles: [{ id: 'reader', name: groups[0], description: '目录借阅' }, { id: 'catalog', name: '系统目录组', is_system: true }] },
        { users: [{ id: 'book-reader', username: 'library-reader', display_name: '图书借阅人', roles: ['reader', ...groups.slice(1)] }] },
        { assignments: [{ id: 'library', userId: 'book-reader', resourceLabel: '地方志' }] },
        { permissions: {} }
    ];
    for (const [i, key] of reads.entries()) mockApi.respond('GET', '/api/rbac/' + key, { json: responses[i] });
    return visit(page,'platform-rbac');
}
function counts(mockApi) {
    return reads.map(key => mockApi.calls('GET', '/api/rbac/' + key).length);
}
async function boxes(locator) {
    return locator.evaluateAll(nodes => nodes.map(n => {
        const { x,y,width,height } = n.getBoundingClientRect();
        return { x,y,width,height };
    }));
}
for (const write of [false, true]) test.describe(write ? 'writer' : 'reader', () => {
    test.use({ appPermissions: ['rbac:read', ...(write ? ['rbac:write'] : [])] });
    for (const [width, theme] of [[1440,'light'],[390,'dark']]) test(width + ' ' + theme, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        const main = await catalog(page, mockApi);
        const refresh = main.getByRole('button',{ name: /刷新$/ });
        await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
        const [r] = await boxes(refresh);
        expect([r.width, r.height]).toEqual([76, 32]);
        for (const [i,name] of lists.entries()) {
            await main.getByRole('tab',{ name: new RegExp('^' + name) }).click();
            const table = main.getByRole('table',{ name, exact: true });
            const row = table.locator('tbody tr').first();
            await expect(row).toBeVisible();
            await expect(main.getByRole('button',{ name: new RegExp(entries[i] + '$') })).toHaveCount(write ? 1 : 0);
            const actions = row.getByRole('button');
            await expect(actions).toHaveCount(write ? (i === 2 ? 1 : 2) : 0);
            if (i === 0) await expect(table.getByRole('row').filter({hasText:'系统目录组'}).getByRole('button')).toHaveCount(0);
            if (i < 2) {
                await expect(row.getByRole('group', { name: '操作', exact: true })).toHaveCount(write ? 1 : 0);
                const [title, detail] = await boxes(row.locator('.rbac-record-name, .rbac-record-description'));
                expect(detail.x).toBe(title.x);
                expect(detail.y - title.y).toBe(title.height);
                if (write) {
                    const [edit, del] = await boxes(actions);
                    expect(del.x - edit.x - edit.width).toBeCloseTo(8,2);
                    expect([edit.height, del.width, del.height].map(Math.round)).toEqual([24,24,24]);
                    await actions.first().focus();
                    await page.keyboard.press('Tab');
                    await expect(actions.last()).toBeFocused();
                }
            }
            if (i === 1) {
                const tags = row.locator('td').nth(1).locator('.rbac-record-badge');
                await expect(tags).toHaveText(groups);
                const b = await boxes(tags);
                expect(b.map(t => [Math.round(t.x - b[0].x), Math.round(t.y - b[0].y), Math.round(t.width), t.height]))
                    .toEqual([[0, 0, 76, 20], [80, 0, 76, 20], [0, 24, 148, 20], [0, 48, 160, 20]]);
            }
            const before = counts(mockApi);
            await refresh.press('Enter');
            await expect.poll(() => counts(mockApi)).toEqual(before.map(n => n + 1));
            await expect(refresh).toBeFocused();
        }
        expect(mockApi.writes()).toEqual([]);
    });
});

test.describe('names of icon-only record actions', () => {
    test.use({ appPermissions: ['rbac:read', 'rbac:write'] });
    test('each list announces the delete action in the selected language', async ({ page, mockApi }) => {
        const main = await catalog(page, mockApi);
        for (const [choice, label] of [[null, '删除'], ['English', 'Delete'], ['Русский', 'Удалить'], ['العربية', 'حذف']]) {
            if (choice) {
                const language = await page.locator('html').getAttribute('lang');
                await page.getByRole('banner').getByRole('button', { name: language, exact: true }).click();
                await page.getByRole('menuitemradio', { name: choice, exact: true }).click();
            }
            for (const name of lists) {
                await main.getByRole('tab', { name: new RegExp('^' + name) }).click();
                const row = main.getByRole('table', { name, exact: true }).locator('tbody tr').first();
                await expect(row.getByRole('button').last()).toHaveAccessibleName(label, { timeout: 1800 });
            }
        }
        expect(mockApi.writes()).toEqual([]);
    });
});
