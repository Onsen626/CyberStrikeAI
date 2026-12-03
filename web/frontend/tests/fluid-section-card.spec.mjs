import { test, expect, visit, label } from './fixtures.mjs';

test('dashboard cards keep titles, metrics and link semantics in the Fluid surface', async ({ page, mockApi }) => {
    const main = await visit(page, 'dashboard');
    const card = main.locator('.dashboard-vulnerability-card');
    await expect(card).toHaveAttribute('data-slot', 'card');
    await expect(card.getByText(label('dashboard.severityDistribution', '漏洞严重程度分布'), { exact: true })).toBeVisible();
    await expect(card.getByRole('link', { name: /查看全部/ }).first()).toBeVisible();
    await expect(card.locator('.dashboard-ring-center strong')).toHaveText('3');
    expect(mockApi.writes()).toEqual([]);
});

test('knowledge history uses Fluid for an unpaged table and a read-only detail drawer', async ({ page, mockApi }) => {
    mockApi.respond('GET', '/api/knowledge/retrieval-logs', { json: {
        logs: [{ id: 'fixture-history', query: '查找示例文档', riskType: '文档', retrievedItems: [] }]
    } });
    const main = await visit(page, 'knowledge-retrieval-logs');
    const table = main.getByRole('table', { name: '检索记录' });
    await expect(table.getByRole('row')).toHaveCount(2);
    await expect(main.locator('.cs-fluid-table-pagination')).toHaveCount(0);
    const link = table.getByRole('button', { name: '查找示例文档', exact: true });
    await link.press('Enter');
    const details = page.getByRole('dialog', { name: '检索日志详情', exact: true });
    await expect(details).toBeVisible();
    await expect(details).toHaveCSS('width', '560px');
    await expect(details.getByText('查找示例文档', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(details).toBeHidden();
    await expect(link).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});
