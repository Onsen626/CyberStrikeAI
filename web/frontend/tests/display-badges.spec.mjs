import { test, expect, visit } from './fixtures.mjs';

test('display badges retain labels and rotate surfaces with the theme', async ({ page, mockApi }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await visit(page, 'dashboard');
    await page.evaluate(async () => {
        const { mountBadges } = await import('/static/app/tests/fixtures/display-badges.jsx');
        const host = document.createElement('section');
        host.setAttribute('aria-label', '状态标签示例');
        document.getElementById('main-content').prepend(host);
        mountBadges(host);
    });
    const fixture = page.getByRole('region', { name: '状态标签示例' });
    const completion = fixture.getByText('已完成', { exact: true }).locator('xpath=..');
    await expect(completion).toHaveCSS('height', '20px');
    await expect(completion).toHaveCSS('color', 'rgb(23, 23, 23)');
    await expect(fixture.getByText('unknown_fixture', { exact: true })).toBeVisible();
    await expect(fixture.getByText('—', { exact: true })).toBeVisible();
    const severity = fixture.locator('[data-severity="medium"]');
    await expect(severity).toHaveText('中危');
    await expect(severity).toHaveCSS('background-color', 'rgb(255, 226, 164)');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(completion).toHaveCSS('color', 'rgb(245, 245, 245)');
    await expect(severity).toHaveCSS('background-color', 'rgb(99, 73, 27)');
    expect(mockApi.writes()).toEqual([]);
});

test('knowledge history remains read-only on refresh and keeps displayed metadata', async ({ page, mockApi }) => {
    mockApi.respond('GET', '/api/knowledge/retrieval-logs', { json: {
        logs: [{ id: 'fixture-log-1', query: '产品文档检索', riskType: '资料分类', retrievedItems: [] }]
    } });
    const main = await visit(page, 'knowledge-retrieval-logs');
    await expect(main.getByText('资料分类', { exact: true })).toBeVisible();
    const refresh = main.getByRole('button', { name: '刷新', exact: true });
    await expect(refresh).toHaveCSS('height', '32px');
    const before = mockApi.calls('GET', '/api/knowledge/retrieval-logs').length;
    await refresh.press('Enter');
    await expect.poll(() => mockApi.calls('GET', '/api/knowledge/retrieval-logs').length).toBeGreaterThan(before);
    expect(mockApi.writes()).toEqual([]);
});

for (const [route, title, resource] of [
    ['knowledge-management', '刷新', '/api/knowledge/items'],
    ['skills-monitor', '刷新', '/api/skills/stats'],
    ['asset-overview', '刷新', '/api/assets/stats'],
    ['api-docs', '重新加载', '/api/openapi/spec'],
]) {
    test(`${route} uses the existing read request after keyboard refresh`, async ({ page, mockApi }) => {
        const main = await visit(page, route);
        const surface = route === 'asset-overview' ? main.locator('.cs-page-header') : main;
        const refresh = surface.getByRole('button', { name: title, exact: true });
        await expect(refresh).toHaveCSS('height', route === 'skills-monitor' ? '32px' : '36px');
        const reads = () => mockApi.calls('GET', resource).filter(call => call.fulfilled).length;
        await expect.poll(reads).toBeGreaterThan(0);
        const before = reads();
        await refresh.press('Enter');
        await expect.poll(reads).toBeGreaterThan(before);
        expect(mockApi.writes()).toEqual([]);
    });
}
