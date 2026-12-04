import { test, expect, visit, paginationLabel } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'knowledge:read'] });
const books = Array.from({ length: 66 }, (_, i) => ({
    id: 'book-' + i, title: '目录书籍 ' + i, category: i % 2 ? '散文' : '图集', content: '馆藏 L&'
}));

async function open(page, mockApi) {
    mockApi.respond('GET', '/api/knowledge/categories', { json: { categories: ['散文', { name: '图集' }] } });
    mockApi.respond('GET', '/api/knowledge/items', (_, url) => {
        const p = url.searchParams, offset = Number(p.get('offset')), limit = Number(p.get('limit'));
        const list = books.filter(b => (!p.has('category') || b.category === p.get('category')) &&
            (b.title.includes(p.get('search') || '') || b.content.includes(p.get('search') || '')));
        return { json: { items: list.slice(offset, offset + limit), total: list.length } };
    });
    const main = await visit(page, 'knowledge-management');
    const toolbar = main.locator('.cs-table-toolbar');
    return { main, search: toolbar.getByPlaceholder('搜索标题或内容'), select: toolbar.getByRole('combobox'),
        latest: () => Object.fromEntries(new URLSearchParams(mockApi.calls('GET', '/api/knowledge/items').at(-1)?.query)) };
}

test.afterEach(async ({ mockApi }) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.every(r => r.method === 'GET')).toBe(true);
});

test('catalog requests each edit immediately and resets both filters to page one', async ({ page, mockApi }) => {
    const { main, search, select, latest } = await open(page, mockApi);
    const first = { limit: '20', offset: '0' };
    await expect.poll(latest).toEqual(first);
    await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
    await expect.poll(latest).toEqual({ ...first, offset: '20' });
    await search.pressSequentially('L');
    await expect.poll(latest).toEqual({ ...first, search: 'L' });
    await search.pressSequentially('&');
    await expect.poll(latest).toEqual({ ...first, search: 'L&' });
    await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
    await expect.poll(latest).toEqual({ ...first, offset: '20', search: 'L&' });
    await select.click();
    await page.getByRole('option').filter({ hasText: '图集' }).click();
    await expect.poll(latest).toEqual({ ...first, category: '图集', search: 'L&' });
    await expect(main.getByRole('table', { name: '知识条目' }).getByText('目录书籍 0', { exact: true })).toBeVisible();
    await search.fill('');
    await expect.poll(latest).toEqual({ ...first, category: '图集' });
});

test('catalog filters fit narrow screens and allow keyboard selection and clearing', async ({ page, mockApi }, testInfo) => {
    const { main, search, select, latest } = await open(page, mockApi);
    await expect(search).toHaveAttribute('data-slot', 'input');
    expect(Math.round((await search.boundingBox()).width)).toBe(220);
    expect(Math.round((await select.boundingBox()).width)).toBe(180);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const field of [search, select]) {
        await expect.poll(async () => {
            const b = await field.boundingBox();
            return b.x >= 0 && b.x + b.width <= 390;
        }).toBe(true);
    }
    await select.focus();
    await select.press('Enter');
    await expect(page.getByRole('option', { name: '图集', exact: true })).toBeVisible();
    await expect(page.getByRole('listbox')).toBeVisible();
    await expect(page.getByRole('listbox')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await testInfo.attach('narrow-catalog-menu', { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect.poll(latest).toEqual({ limit: '20', offset: '0', category: '图集' });
    await expect(page.getByRole('listbox')).toBeHidden();
    await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
    await expect.poll(latest).toEqual({ limit: '20', offset: '20', category: '图集' });
    await select.focus();
    await page.keyboard.press('Tab');
    const clear = page.getByRole('button', { name: '清除分类', exact: true });
    await expect(clear).toBeFocused();
    await clear.press('Enter');
    await expect.poll(latest).toEqual({ limit: '20', offset: '0' });
    await expect(select).toBeFocused();
    await expect(select).toContainText('全部分类');
});
