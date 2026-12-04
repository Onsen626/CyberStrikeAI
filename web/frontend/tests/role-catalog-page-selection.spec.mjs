import { expect, test, visit } from './fixtures.mjs';

const items = Array.from({ length: 22 }, (_, i) => ({ name: '馆藏条目' + (i + 1) }));
const path = '/api/config/tools';
for (const [width, colorScheme] of [[1440, 'light'], [390, 'dark']]) {
    test.describe(width + ' ' + colorScheme, () => {
        test.use({ viewport: { width, height: 900 }, colorScheme, appPermissions: ['auth:self', 'roles:read', 'roles:write', 'config:read'] });
        test('keyboard selection survives paging and cancel discards local changes', async ({ page, mockApi }) => {
            mockApi.respond('GET', '/api/roles', { json: { roles: [{ name: '编目员', tools: [items[0].name] }] } });
            mockApi.respond('GET', path, (_, url) => {
                const start = (Number(url.searchParams.get('page')) - 1) * 20;
                return { json: { tools: items.slice(start, start + 20), total: items.length } };
            });
            const main = await visit(page, 'roles-management');
            const edit = main.getByRole('row').filter({ hasText: '编目员' }).getByRole('button', { name: /编辑/ });
            await edit.press('Enter');
            const dialog = page.getByRole('dialog');
            const checkbox = i => dialog.getByRole('checkbox', { name: items[i].name, exact: true });
            const next = dialog.getByRole('button', { name: 'Next' });
            const prev = dialog.getByRole('button', { name: 'Previous' });
            await expect(checkbox(0)).toBeChecked();
            await checkbox(0).focus();
            await page.keyboard.press('Tab');
            await expect(checkbox(1)).toBeFocused();
            await page.keyboard.press('Space');
            await expect(checkbox(1)).toBeChecked();
            await next.press('Enter');
            await checkbox(20).press('Space');
            await prev.press('Enter');
            await expect(checkbox(1)).toBeChecked();
            await next.press('Enter');
            await expect(checkbox(20)).toBeChecked();
            await dialog.getByRole('button', { name: '取消', exact: true }).press('Enter');
            await expect(dialog).toBeHidden();
            await expect(edit).toBeFocused();
            await edit.press('Enter');
            await expect(checkbox(0)).toBeChecked();
            await expect(checkbox(1)).not.toBeChecked();
            await next.press('Enter');
            await expect(checkbox(20)).not.toBeChecked();
            expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
            await page.keyboard.press('Escape');
            await expect(dialog).toBeHidden();
            expect(mockApi.writes()).toEqual([]);
            const pages = mockApi.calls('GET', path).map(r => new URLSearchParams(r.query));
            expect(pages.every(q => q.get('page_size') === '20')).toBe(true);
            expect(new Set(pages.map(q => q.get('page')))).toEqual(new Set(['1', '2']));
        });

        test('filter across two pages, clear the search and cancel the selected draft', async ({ page, mockApi }) => {
            const records = [...items, { name: '期刊索引' }];
            mockApi.respond('GET', '/api/roles', { json: { roles: [{ name: '编目员', tools: ['期刊索引'] }] } });
            mockApi.respond('GET', path, (_, url) => {
                const search = url.searchParams.get('search') || '';
                const filtered = records.filter(r => r.name.includes(search));
                const start = (Number(url.searchParams.get('page')) - 1) * 20;
                return { json: { tools: filtered.slice(start, start + 20), total: filtered.length } };
            });
            const main = await visit(page, 'roles-management');
            const edit = main.getByRole('row').filter({ hasText: '编目员' }).getByRole('button', { name: /编辑/ });
            await edit.press('Enter');
            const drawer = page.getByRole('dialog');
            const search = drawer.getByPlaceholder('搜索工具名称或描述');
            const check = name => drawer.getByRole('checkbox', { name, exact: true });
            const next = drawer.getByRole('button', { name: 'Next' });
            const prev = drawer.getByRole('button', { name: 'Previous' });
            await next.press('Enter');
            await expect(check('期刊索引')).toBeChecked();
            await search.fill('馆藏');
            await expect(check(items[0].name)).toBeVisible();
            await check(items[0].name).press('Space');
            await next.press('Enter');
            await expect(check('期刊索引')).toHaveCount(0);
            await check(items[20].name).press('Space');
            await prev.press('Enter');
            await expect(check(items[0].name)).toBeChecked();
            await search.fill('');
            await expect(drawer.getByText('共 23 个工具')).toBeVisible();
            await next.press('Enter');
            await expect(check('期刊索引')).toBeChecked();
            await expect(check(items[20].name)).toBeChecked();
            await drawer.getByRole('button', { name: '取消', exact: true }).press('Enter');
            await expect(edit).toBeFocused();
            await edit.press('Enter');
            await expect(search).toHaveValue('');
            await expect(check(items[0].name)).not.toBeChecked();
            await next.press('Enter');
            await expect(check(items[20].name)).not.toBeChecked();
            await expect(check('期刊索引')).toBeChecked();
            await page.keyboard.press('Escape');
            await expect(drawer).toBeHidden();
            const queries = mockApi.calls('GET', path).map(r => new URLSearchParams(r.query));
            expect(new Set(queries.filter(q => q.get('search') === '馆藏').map(q => q.get('page')))).toEqual(new Set(['1', '2']));
            expect(queries.every(q => q.get('page_size') === '20')).toBe(true);
            expect(mockApi.writes()).toEqual([]);
        });
    });
}
