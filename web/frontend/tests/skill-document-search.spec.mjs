import { expect, test, visit, paginationLabel } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'skills:read'] });
const path = '/api/skills';
for (const width of [390, 1440]) {
    test('filter ordinary document records from the keyboard at ' + width, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 820 });
        const docs = Array.from({ length: 24 }, (_, i) => ({
            id: 'book-' + i, name: '书目-' + (i + 1), description: i < 2 ? '诗集' : '散文'
        }));
        mockApi.respond('GET', path, (_, url) => {
            const q = url.searchParams;
            const matches = docs.filter(doc => doc.description.includes(q.get('search') || ''));
            return { json: { skills: matches.slice(+q.get('offset'), +q.get('offset') + +q.get('limit')), total: matches.length } };
        });
        const main = await visit(page, 'skills-management');
        const table = main.getByRole('table', { name: '技能列表' });
        const search = main.getByPlaceholder('搜索技能名称或描述');
        await expect(main.getByRole('button', { name: '新建技能' })).toHaveCount(0);
        await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
        await expect(table.getByText('书目-21', { exact: true })).toBeVisible();
        const box = await search.boundingBox();
        // Semi's original outer box was 280 × 32 including icon, padding and border.
        expect([box.width, box.height]).toEqual([280, 32]);
        await search.fill('诗集');
        await expect(table.getByRole('row')).toHaveCount(3);
        await expect(table.getByText('书目-1', { exact: true })).toBeVisible();
        expect(Object.fromEntries(new URLSearchParams(mockApi.calls('GET', path).at(-1).query)))
            .toEqual({ search: '诗集', limit: '20', offset: '0' });
        await search.press('ControlOrMeta+a');
        await search.press('Backspace');
        await expect(table.getByRole('row')).toHaveCount(21);
        expect(new URLSearchParams(mockApi.calls('GET', path).at(-1).query).has('search')).toBe(false);
        await expect(search).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
        await expect(search).toHaveClass(/cs-fluid-text-field/, { timeout: 500 });
    });
}
