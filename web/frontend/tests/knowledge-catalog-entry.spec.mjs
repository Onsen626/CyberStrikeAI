import { expect, test, visit } from './fixtures.mjs';

const books = [
    { id: 'book-1', title: '春日书目', filePath: '藏书/春日.md' },
    { id: 'book-2', title: '', filePath: '藏书/冬日.md' }
];
const addButton = main => main.getByRole('button', { name: /新增知识$/ });

async function catalog(page, mockApi, scheme = 'light') {
    await page.route('**/*', route => {
        if (route.request().method() === 'GET') return route.fallback();
        mockApi.unexpected.push(route.request().method() + ' ' + route.request().url());
        return route.abort();
    });
    mockApi.respond('GET', '/api/knowledge/items', { json: { items: books, total: books.length } });
    const main = await visit(page, 'knowledge-management');
    const table = main.getByRole('table', { name: '知识条目' });
    for (const text of [books[0].title, books[1].filePath]) {
        const cell = table.getByRole('cell', { name: text, exact: true });
        await expect(cell).toBeVisible();
        const title = cell.getByText(text, { exact: true });
        const style = await title.evaluate(el => {
            const s = getComputedStyle(el);
            return [s.fontWeight, s.fontSize, s.lineHeight, s.color];
        });
        expect(style).toEqual(['600', '14px', '20px', scheme === 'dark' ? 'rgb(232, 237, 246)' : 'rgb(25, 36, 56)']);
    }
    await expect(table.getByText(books[0].filePath)).toHaveCount(0);
    return main;
}

test.describe('catalog writer', () => {
    test.use({ appPermissions: ['knowledge:read', 'knowledge:write'] });
    for (const [width, scheme] of [[1440, 'light'], [390, 'dark']]) {
        test('opens by keyboard and returns focus at ' + width, async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 850 });
            await page.emulateMedia({ colorScheme: scheme });
            const add = addButton(await catalog(page, mockApi, scheme));
            const box = await add.boundingBox();
            expect([box.width, box.height]).toEqual([104, 32]);
            await add.focus();
            const prior = mockApi.requests.filter(r => r.path.startsWith('/api/knowledge/')).length;
            await add.press('Enter');
            const editor = page.getByRole('dialog', { name: '新增知识项' });
            await expect(editor).toBeVisible();
            await editor.getByRole('button', { name: '取消', exact: true }).press('Enter');
            await expect(editor).toBeHidden();
            await expect(add).toBeFocused();
            expect(mockApi.requests.filter(r => r.path.startsWith('/api/knowledge/'))).toHaveLength(prior);
        });
    }
});

test.describe('catalog reader', () => {
    test.use({ appPermissions: ['knowledge:read'] });
    test('reads both titles without the add action', async ({ page, mockApi }) => {
        await expect(addButton(await catalog(page, mockApi))).toHaveCount(0);
    });
});
