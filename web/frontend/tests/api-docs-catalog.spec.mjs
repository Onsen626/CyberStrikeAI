import { expect, test, visit } from './fixtures.mjs';

const spec = '/api/openapi/spec';
const paths = {
    '/library/books': { get: { summary: '查阅书目', tags: ['目录'] }, post: { summary: 'New book', tags: ['目录'] } },
    '/library/loans': { get: { summary: '书籍借阅', tags: ['借阅'] } }
};
test.use({ appPermissions: ['auth:self', 'openapi:read'] });
for (const width of [1440, 390]) test(width + ': local reference filters keep the selected entry and request no examples', async ({ page, mockApi }) => {
    await page.setViewportSize({ width, height: 860 });
    await page.route('**/*', route => {
        const r = route.request(), path = new URL(r.url()).pathname;
        if (r.method() === 'GET' && (!path.startsWith('/api/') || ['/api/auth/validate', '/api/notifications/summary', spec].includes(path))) return route.fallback();
        mockApi.unexpected.push(r.method() + ' ' + path);
        return route.abort();
    });
    mockApi.respond('GET', spec, { json: { info: { description: '图书馆参考手册' }, paths } });
    const main = await visit(page, 'api-docs');
    const sidebar = main.locator('.api-docs-sidebar');
    const search = sidebar.getByPlaceholder('搜索路径或说明'), method = sidebar.getByRole('combobox');
    const rows = sidebar.locator('.api-docs-list').getByRole('button');
    await expect(rows).toHaveCount(3);
    const initialReads = mockApi.calls('GET', spec).length;
    expect(initialReads).toBeGreaterThan(0);
    const metrics = await Promise.all([search, method].map(locator => locator.evaluate(el => {
        const box = (el.closest('.semi-input-wrapper') || el).getBoundingClientRect();
        return [box.x, box.y, box.width, box.height];
    })));
    expect(metrics).toEqual(width === 1440 ? [[273, 189, 298, 32], [273, 229, 298, 32]] : [[33, 211, 324, 32], [33, 251, 324, 32]]);
    await rows.last().click();
    await expect(main.locator('.api-docs-detail-head')).toHaveText('GET/library/loans');
    await search.fill('NEW BOOK');
    await expect(rows).toHaveCount(1);
    await expect(rows).toHaveText(['POST/library/books']);
    await search.fill('');
    await expect(main.locator('.api-docs-detail-head')).toHaveText('GET/library/loans');
    await method.press('Enter');
    const options = page.getByRole('option');
    await expect(options).toHaveText(['全部方法', 'GET', 'POST', 'PUT', 'DELETE', 'PATCH']);
    await options.nth(2).click();
    await expect(rows).toHaveText(['POST/library/books']);
    await search.fill('不存在');
    await expect(rows).toHaveCount(0);
    await expect(main.getByText('没有匹配的接口')).toBeVisible();
    await expect(main.getByText('选择左侧接口查看详情')).toBeVisible();
    expect(mockApi.calls('GET', spec)).toHaveLength(initialReads);
    expect(mockApi.writes()).toEqual([]);
    await expect(method).toHaveAccessibleName('请求方法', { timeout: 1500 });
});
