import { test, expect, visit, label } from './fixtures.mjs';

test('dashboard cards keep titles, metrics and link semantics in the Fluid surface', async ({ page, mockApi }) => {
    const main = await visit(page, 'dashboard');
    const card = main.locator('.dashboard-vulnerability-card');
    await expect(card).toHaveAttribute('data-slot', 'card');
    await expect(card.getByText(label('dashboard.severityDistribution', '漏洞严重程度分布'), { exact: true })).toBeVisible();
    await expect(card.getByRole('link', { name: /查看全部/ }).first()).toBeVisible();
    await expect(card.locator('.dashboard-ring-center strong')).toHaveText('3');
    const reload = main.getByRole('button', { name: label('common.refresh', '刷新'), exact: true });
    await expect(reload).toHaveClass(/cs-fluid-control/);
    await expect(reload).toBeEnabled();
    const before = mockApi.calls('GET', '/api/vulnerabilities/stats').length;
    await reload.click();
    await expect.poll(() => mockApi.calls('GET', '/api/vulnerabilities/stats').length).toBeGreaterThan(before);
    expect(mockApi.writes()).toEqual([]);
});

test('knowledge history uses Fluid for an unpaged table and a read-only detail drawer', async ({ page, mockApi }) => {
    mockApi.respond('GET', '/api/knowledge/retrieval-logs', { json: {
        logs: Array.from({ length: 25 }, (_, i) => ({
            id: 'library-' + (i + 1), query: '馆藏查询 ' + (i + 1), riskType: '文档', retrievedItems: []
        }))
    } });
    const main = await visit(page, 'knowledge-retrieval-logs');
    const table = main.getByRole('table', { name: '检索记录' });
    await expect(table.getByRole('row')).toHaveCount(26);
    await expect(main.locator('.cs-fluid-table-pagination')).toHaveCount(0);
    expect(new URLSearchParams(mockApi.calls('GET', '/api/knowledge/retrieval-logs').at(-1).query).get('limit')).toBe('50');
    const last = table.getByRole('row').filter({ hasText: '馆藏查询 25' });
    const link = last.getByRole('button', { name: '馆藏查询 25', exact: true });
    await link.press('Enter');
    const details = page.getByRole('dialog', { name: '检索日志详情', exact: true });
    await expect(details).toBeVisible();
    await expect(details).toHaveCSS('width', '560px');
    await expect(details.getByText('馆藏查询 25', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(details).toBeHidden();
    await expect(link).toBeFocused();
    const view = last.getByRole('button', { name: '详情', exact: true });
    await expect(view).toHaveClass(/cs-fluid-control/);
    await view.press('Enter');
    await expect(details.getByText('馆藏查询 25', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(view).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});
