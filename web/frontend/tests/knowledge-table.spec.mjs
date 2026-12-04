import { test, expect, visit } from './fixtures.mjs';

function mockKnowledgeList(mockApi) {
    const docs = Array.from({ length: 35 }, (_, index) => ({
        id: 'fixture-doc-' + (index + 1),
        title: '参考资料 ' + String(index + 1).padStart(2, '0'),
        category: '产品文档',
        content: '普通参考文档内容',
        updatedAt: '2026-11-18T12:30:00.000Z',
    }));
    mockApi.respond('GET', '/api/knowledge/items', (_, url) => {
        const limit = Number(url.searchParams.get('limit'));
        const offset = Number(url.searchParams.get('offset'));
        const search = url.searchParams.get('search') || '';
        const matching = docs.filter(doc => doc.title.includes(search));
        return { json: { items: matching.slice(offset, offset + limit), total: matching.length } };
    });
}

test('knowledge list shows the server total on page two and resets when page size changes', async ({ page, mockApi }) => {
    mockKnowledgeList(mockApi);
    const main = await visit(page, 'knowledge-management');
    const table = main.getByRole('table', { name: '知识条目', exact: true });
    const limiter = main.getByRole('combobox').filter({ hasText: /^每页条数：/ });

    await expect(table.getByText('参考资料 01', { exact: true })).toBeVisible();
    await expect(table.getByRole('row')).toHaveCount(21); // header plus 20 default records
    await limiter.click();
    await expect(page.getByRole('option')).toHaveText([10, 20, 50, 100].map(n => '每页条数：' + n));
    await page.getByRole('option', { name: /每页条数：10$/ }).click();
    await expect(table.getByRole('row')).toHaveCount(11);

    await main.getByRole('button', { name: 'Page 2', exact: true }).click();
    await expect(table.getByText('参考资料 11', { exact: true })).toBeVisible();
    await expect(table.getByText('参考资料 01', { exact: true })).toHaveCount(0);
    await expect(main.getByText('总知识项：35', { exact: true })).toBeVisible();
    expect(mockApi.calls('GET', '/api/knowledge/items').some(({ query }) => {
        const params = new URLSearchParams(query);
        return params.get('limit') === '10' && params.get('offset') === '10';
    })).toBe(true);

    await limiter.click();
    await page.getByRole('option', { name: /每页条数：20$/ }).click();
    await expect(table.getByText('参考资料 01', { exact: true })).toBeVisible();
    expect(new URLSearchParams(mockApi.calls('GET', '/api/knowledge/items').at(-1).query).get('offset')).toBe('0');
    expect(mockApi.writes()).toEqual([]);
});

test('knowledge list retains loading, the empty result, refresh and the action label', async ({ page, mockApi }) => {
    mockKnowledgeList(mockApi);
    const main = await visit(page, 'knowledge-management');
    const table = main.getByRole('table', { name: '知识条目', exact: true });
    const first = table.getByRole('row').filter({ hasText: '参考资料 01' });
    await first.getByRole('button', { name: '查看', exact: true }).click();
    const detail = page.getByRole('dialog', { name: '参考资料 01', exact: true });
    await expect(detail.getByText('普通参考文档内容', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();

    let release;
    const pending = new Promise(ok => { release = ok; });
    mockApi.respond('GET', '/api/knowledge/items', async () => {
        await pending;
        return { json: { items: [], total: 0 } };
    });
    await main.getByRole('button', { name: /刷新$/ }).click();
    try {
        await expect(table).toHaveAttribute('aria-busy', 'true');
        await expect(table.getByText('暂无数据', { exact: true })).toHaveCount(0);
    } finally {
        release();
    }
    await expect(table).toHaveAttribute('aria-busy', 'false');
    await expect(table.getByText('暂无数据', { exact: true })).toBeVisible();
    expect(mockApi.writes()).toEqual([]);
});

test('an unpaged Fluid table retains row identifiers, selection and independent row actions', async ({ page }) => {
    await visit(page, 'dashboard');
    await page.evaluate(async () => {
        const host = document.createElement('section');
        host.setAttribute('aria-label', '表格示例');
        document.body.appendChild(host);
        const { mount } = await import('/static/app/tests/fixtures/fluid-table.jsx');
        mount(host);
    });
    const scope = page.getByRole('region', { name: '表格示例', exact: true });
    // App shell fills one viewport, so scroll to the isolated fixture region.
    const table = scope.getByRole('table', { name: '普通资料列表', exact: true });
    const first = table.getByRole('row').filter({ hasText: '橙色笔记' });
    await expect(table.getByRole('row')).toHaveCount(3);
    await expect(scope.getByRole('combobox')).toHaveCount(0);
    await first.getByRole('checkbox', { name: '橙色笔记' }).press('Space');
    const selected = scope.getByRole('status', { name: '选中标识' });
    const opened = scope.getByRole('status', { name: '打开标识' });
    await expect(selected).toHaveText('a-17');
    await expect(opened).toHaveText('无');
    await first.getByRole('button', { name: '标记' }).click();
    await expect(scope.getByRole('status', { name: '操作标识' })).toHaveText('a-17');
    await expect(opened).toHaveText('无');
    await first.getByText('橙色笔记', { exact: true }).click();
    await expect(opened).toHaveText('a-17');
    await first.getByRole('checkbox', { name: '橙色笔记' }).press('Space');
    await expect(selected).toHaveText('无');
    await scope.getByRole('button', { name: '刷新' }).click();
    await expect(scope.getByRole('status', { name: '刷新次数' })).toHaveText('1');
});
