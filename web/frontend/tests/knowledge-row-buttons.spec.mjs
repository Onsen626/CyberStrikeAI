import { expect, test, visit } from './fixtures.mjs';

const book = { id: 'book-review', title: '小王子读书笔记', category: '书籍', content: '讨论第三章中的旅行见闻。' };
const btn = (root, name) => root.getByRole('button', { name, exact: true });

async function openList(page, mockApi) {
    mockApi.respond('GET', '/api/knowledge/items', { json: { items: [book], total: 1 } });
    const main = await visit(page, 'knowledge-management');
    const row = main.getByRole('row').filter({ hasText: book.title });
    return row.getByRole('cell').last();
}

test.describe('knowledge writer', () => {
    test.use({ appPermissions: ['knowledge:read', 'knowledge:write'] });

    for (const width of [1440, 390]) {
        test(`row actions preserve order and operate on the selected book at ${width}px`, async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 800 });
            const cell = await openList(page, mockApi);
            const view = btn(cell, '查看'), edit = btn(cell, '编辑'), remove = btn(cell, '删除');
            const actions = cell.getByRole('group', { name: '操作', exact: true });
            await expect(actions.getByRole('button')).toHaveCount(3, { timeout: 1800 });
            await view.focus();
            await view.press('Tab');
            await expect(edit).toBeFocused();
            await edit.press('Tab');
            await expect(remove).toBeFocused();
            await remove.press('Enter');
            const confirmation = page.getByRole('dialog', { name: `删除知识项「${book.title}」？` });
            await expect(confirmation).toBeVisible();
            await btn(confirmation, '取消').click();
            await expect(remove).toBeFocused();

            await view.click();
            const details = page.getByRole('dialog', { name: book.title, exact: true });
            await expect(details.getByText(book.content, { exact: true })).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(details).toBeHidden();
            await edit.click();
            const editor = page.getByRole('dialog', { name: '编辑知识项' });
            await expect(editor.getByRole('textbox', { name: '标题', exact: true })).toHaveValue(book.title);
            await page.keyboard.press('Escape');
            await expect(editor).toBeHidden();
            expect(mockApi.writes()).toEqual([]);

            const boxes = await cell.getByRole('button').evaluateAll(nodes => nodes.map(node => {
                const b = node.getBoundingClientRect(), c = node.closest('td').getBoundingClientRect();
                return [b.left - c.left, b.top - c.top, b.width, b.height];
            }));
            expect(boxes.map(([left, , w, h]) => [left, w, h])).toEqual([
                [12, 52, 24], [72, 24, 24], [104, 24, 24]
            ]);
            expect(boxes.map(([, top]) => top)).toEqual([boxes[0][1], boxes[0][1], boxes[0][1]]);
            await expect(cell.locator('button.cs-fluid-control')).toHaveCount(3, { timeout: 1000 });
        });
    }
});
test.describe('knowledge reader', () => {
    test.use({ appPermissions: ['knowledge:read'] });
    test('offers only the book details action', async ({ page, mockApi }) => {
        const cell = await openList(page, mockApi);
        await expect(cell.getByRole('button')).toHaveCount(1);
        await btn(cell, '查看').click();
        await expect(page.getByRole('dialog', { name: book.title })).toBeVisible();
        expect(mockApi.writes()).toEqual([]);
    });
});
