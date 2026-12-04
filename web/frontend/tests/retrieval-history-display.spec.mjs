import { expect, test, visit } from './fixtures.mjs';

const query = '图书馆有哪些适合读书会讨论的诗集？'.repeat(8);
const longId = 'reading-group-' + 'spring-'.repeat(25) + 'poetry';
const books = [
    { id: 'poetry', query, conversationId: longId, retrievedItems: [{ title: '春日诗选' }] },
    { id: 'prose', query: '散文书单', conversationId: 'autumn', retrievedItems: [] },
];
test.use({ appPermissions: ['knowledge:read'] });

async function open(page, mockApi) {
    mockApi.respond('GET', '/api/knowledge/retrieval-logs', { json: { logs: books } });
    const main = await visit(page, 'knowledge-retrieval-logs');
    const table = main.getByRole('table', { name: '检索记录' });
    return { main, table, row: table.getByRole('row').filter({ hasText: query }) };
}

for (const width of [1440, 390]) {
    test(`both detail triggers and the filter row preserve their behavior at ${width}px`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        const { main, row } = await open(page, mockApi);
        const name = row.getByRole('button', { name: query, exact: true });
        const details = row.getByRole('button', { name: '详情', exact: true });
        const filters = await Promise.all(['按会话 ID 过滤', '条数'].map(text => main.getByPlaceholder(text).boundingBox()));
        expect(filters.map(b => [b.width, b.height])).toEqual([[260, 32], [100, 32]]);
        expect(filters[1].x - (filters[0].x + filters[0].width)).toBe(8);
        expect(filters[1].y).toBe(filters[0].y);
        const textLines = await name.evaluate(el => {
            const node = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
            const range = document.createRange();
            range.selectNodeContents(node);
            return range.getClientRects().length;
        });
        expect(textLines).toBeGreaterThan(1);
        await name.press('Enter');
        const drawer = page.getByRole('dialog', { name: '检索日志详情' });
        await expect(drawer.getByText(query, { exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(name).toBeFocused();
        await name.press('Tab');
        await expect(details).toBeFocused();
        await details.click();
        await expect(drawer.getByText(longId, { exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(details).toBeFocused();
        await expect(row.getByText('1 条', { exact: true })).toBeVisible();
        expect(mockApi.writes()).toEqual([]);
        await expect(name).toHaveClass(/cs-fluid-control/, { timeout: 500 });
    });
}

test('the tooltip reveals only a clipped conversation identifier', async ({ page, mockApi }) => {
    const { table, row } = await open(page, mockApi);
    const clipped = row.getByRole('cell').nth(3).locator(':scope > span');
    const short = table.getByText('autumn', { exact: true });
    // Auto-sized columns may fit even a long ID. Constrain only this test table
    // to exercise the same record both with and without actual clipping.
    await table.evaluate(el => { el.style.tableLayout = 'fixed'; el.style.width = '900px'; });
    const tooltip = page.locator('body > :not(#root)').getByText(longId, { exact: true });
    const fits = node => node.scrollWidth <= node.clientWidth;
    await expect.poll(() => clipped.evaluate(fits)).toBe(false);
    await clipped.hover();
    await expect(tooltip).toBeVisible();
    await short.hover();
    await expect(tooltip).toBeHidden();
    await page.waitForTimeout(500);
    await expect(page.locator('body > :not(#root)').getByText('autumn', { exact: true })).toBeHidden();
    await table.evaluate(el => { el.style.tableLayout = ''; el.style.width = ''; });
    await clipped.hover();
    await expect.poll(() => clipped.evaluate(fits)).toBe(true);
    // Wait past the hover delay: a fitting ID must not open a late popup.
    await page.waitForTimeout(500);
    await expect(tooltip).toBeHidden();
    expect(mockApi.writes()).toEqual([]);
});

test('refresh stays focused and keyboard-operable while a read is pending', async ({ page, mockApi }) => {
    const { main } = await open(page, mockApi);
    const row = main.getByRole('row').filter({ hasText: query });
    await expect(row).toBeVisible();
    const path = '/api/knowledge/retrieval-logs';
    const refresh = main.getByRole('button', { name: '刷新', exact: true });
    const reads = () => mockApi.calls('GET', path);
    const initialCount = reads().length;
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    mockApi.respond('GET', path, async () => {
        await pending;
        return { json: { logs: books } };
    });

    try {
        await refresh.click();
        await expect.poll(() => reads().length).toBe(initialCount + 1);
        await expect(refresh).toBeEnabled({ timeout: 1000 });
        await expect(refresh).toBeFocused();
        for (const [index, key] of ['Enter', 'Space'].entries()) {
            await page.keyboard.press(key);
            await expect.poll(() => reads().length).toBe(initialCount + index + 2);
        }
        const box = await refresh.boundingBox();
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        expect(reads()).toHaveLength(initialCount + 3);
    } finally {
        release();
    }

    await expect(row).toBeVisible();
    expect(reads().slice(initialCount).map(request => request.query)).toEqual(Array(3).fill('?limit=50'));
    expect(mockApi.writes()).toEqual([]);
});
