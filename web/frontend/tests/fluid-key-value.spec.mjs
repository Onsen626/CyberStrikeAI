import { expect, test, visit } from './fixtures.mjs';

for (const width of [1440, 390]) {
    test(`public field descriptions announce term and value and fit at ${width}px`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        const id = 'fixture-' + 'reading-room-'.repeat(13);
        const query = '周末阅览室开放时间';
        mockApi.respond('GET', '/api/knowledge/retrieval-logs', {
            json: { logs: [{ id, query }], total: 1 }
        });
        const main = await visit(page, 'knowledge-retrieval-logs');
        await main.getByRole('button', { name: query, exact: true }).click();
        const dialog = page.getByRole('dialog', { name: '检索日志详情' });
        const term = name => dialog.getByRole('term').filter({ hasText: name });
        const record = term(/^日志 ID$/);
        const search = term(/^检索语句$/);
        await expect(record).toBeVisible();
        const descriptions = dialog.getByRole('definition');
        await expect(descriptions).toHaveCount(6);
        await expect(descriptions.nth(0)).toHaveText(id);
        await expect(descriptions.nth(1)).toHaveText(query);
        await expect(descriptions.nth(2)).toHaveText('—');
        const [first, second] = await Promise.all([record.boundingBox(), search.boundingBox()]);
        if (width > 640) {
            expect(Math.abs(first.y - second.y)).toBeLessThan(2);
            expect(second.x).toBeGreaterThan(first.x);
        } else {
            expect(Math.abs(first.x - second.x)).toBeLessThan(2);
            expect(second.y).toBeGreaterThan(first.y);
        }
        expect(await descriptions.nth(0).evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
        expect(mockApi.writes()).toEqual([]);
    });
}
