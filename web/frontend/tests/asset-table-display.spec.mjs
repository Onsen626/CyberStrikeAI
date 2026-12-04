import { test, expect, visit, label, paginationLabel } from './fixtures.mjs';

const list = '/api/assets';
const book = { id: 'catalog-a', host: '珍本馆藏目录', domain: 'catalog.example.test',
    project_id: 'reading-room', project_name: '图书馆阅览室', source: '书目登记',
    last_seen_at: '2024-01-02T03:04:05Z', vulnerability_count: 0, title: '江南书目' };
const next = { ...book, id: 'catalog-b', host: '地方志馆藏目录', domain: '', last_seen_at: null };
const facts = list + '/' + book.id + '/facts';

for (const [width, permissions] of [[1440, []], [390, ['asset:write', 'asset:delete']],
    [1440, ['asset:write']], [1440, ['asset:delete']]]) {
    test.describe(permissions.join(', ') || 'read only', () => {
        test.use({ appPermissions: ['auth:self', 'asset:read', 'project:read', ...permissions] });
        test('catalog table preserves layout, selection, keyboard and detail focus at ' + width, async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 900 });
            mockApi.respond('GET', list, (_, url) => ({ json: {
                assets: [url.searchParams.get('page') === '2' ? next : book], total: 21
            } }));
            mockApi.respond('GET', '/api/projects', { json: { projects: [{ id: book.project_id, name: book.project_name }], total: 1 } });
            mockApi.respond('GET', facts, { json: { facts: [] } });
            const main = await visit(page, 'asset-library?project_id=' + book.project_id);
            const table = main.getByRole('table', { name: label('nav.assetLibrary') });
            const check = table.getByRole('checkbox', { name: book.host, exact: true });
            const row = table.getByRole('row').filter({ has: page.getByRole('checkbox', { name: book.host, exact: true }) });
            const cells = row.getByRole('cell'), actions = cells.last().getByRole('button');
            const expected = ['查看', ...(permissions.includes('asset:write') ? ['编辑'] : []),
                ...(permissions.includes('asset:delete') ? ['删除'] : [])];
            await expect(actions).toHaveText(expected);
            const sizes = await actions.evaluateAll(nodes => nodes.map(el => {
                const bounds = el.getBoundingClientRect(), cell = el.closest('td').getBoundingClientRect();
                return [bounds.width, bounds.height, +(bounds.left - cell.left).toFixed(2)];
            }));
            const metrics = await table.evaluate(el => ({ table: el.offsetWidth,
                scroll: el.closest('.cs-table-scroll').clientWidth,
                cols: [...el.querySelectorAll('th')].map(th => th.style.width) }));
            console.log('asset layout', width, JSON.stringify({ sizes, metrics }));
            expect(sizes).toEqual(expected.map((_, i) => [52, 24, 12 + 56 * i]));
            expect(metrics.table).toBe(1248);
            expect(metrics.cols).toEqual(['', '260px', '150px', '160px', '120px', '150px', '170px', '190px']);
            if (width === 390) expect(metrics.scroll).toBeLessThan(metrics.table);
            const address = row.getByText(book.domain, { exact: true });
            const count = cells.nth(5).getByText('0', { exact: true });
            const date = cells.nth(6).getByText(/^2024\/1\/2/);
            for (const text of [address, count, date]) {
                await expect(text).toHaveCSS('font-size', '12px');
                await expect(text).toHaveCSS('line-height', '16px');
            }
            const dialog = page.getByRole('dialog', { name: label('assets.detailTitle') });
            await row.getByText(book.source, { exact: true }).click();
            await expect(dialog).toHaveCount(0);
            await expect(check).not.toBeChecked();
            await table.getByRole('checkbox', { name: label('common.selectAllOnPage') }).check();
            await expect(check).toBeChecked();
            const view = actions.first();
            await check.focus();
            await page.keyboard.press('Tab');
            await expect(view).toBeFocused();
            for (let i = 1; i < expected.length; i++) {
                await page.keyboard.press('Tab');
                await expect(actions.nth(i)).toBeFocused();
            }
            for (let i = expected.length - 2; i >= 0; i--) {
                await page.keyboard.press('Shift+Tab');
                await expect(actions.nth(i)).toBeFocused();
            }
            await page.keyboard.press('Enter');
            await expect(dialog.getByText(book.title, { exact: true })).toBeVisible();
            await expect(page).toHaveURL(/id=catalog-a/);
            await page.keyboard.press('Escape');
            await expect(dialog).toBeVisible();
            await dialog.getByRole('button', { name: '关闭', exact: true }).first().press('Enter');
            await expect(dialog).toBeHidden();
            await expect(view).toBeFocused();
            await expect(check).toBeChecked();
            const classes = await actions.evaluateAll(nodes => nodes.map(el => el.className));
            await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
            await expect(table.getByRole('checkbox', { name: next.host, exact: true })).not.toBeChecked();
            await expect(check).toHaveCount(0);
            const nextRow = table.getByRole('row').last();
            await expect(nextRow.getByRole('cell').nth(1)).toContainText('—');
            await expect(nextRow.getByRole('cell').nth(6)).toHaveText('—');
            for (const read of mockApi.calls('GET', list)) expect(new URLSearchParams(read.query).get('project_id')).toBe(book.project_id);
            expect(mockApi.calls('GET', facts)).toHaveLength(1);
            expect(mockApi.requests.every(r => r.method === 'GET' &&
                ['/api/auth/validate', '/api/notifications/summary', '/api/projects', list, facts].includes(r.path))).toBe(true);
            for (const cls of classes) expect(cls).toMatch(/cs-fluid-control/);
        });
    });
}
