import { test, expect, visit, VULNERABILITY } from './fixtures.mjs';

const statuses = [
    ['open', '待处理'],
    ['confirmed', '已确认'],
    ['false_positive', '误报'],
    ['fixed', '已修复'],
    ['ignored', '已忽略']
];

test('dashboard and finding list show identical text for the same known finding status', async ({ page, mockApi }) => {
    mockApi.respond('GET', '/api/vulnerabilities', { json: {
        vulnerabilities: statuses.map(([status], index) => ({
            ...VULNERABILITY, id: `fixture-status-${index}`, title: `演示记录 ${index + 1}`, status
        })), total: statuses.length
    } });
    const dashboard = await visit(page, 'dashboard');
    const overview = dashboard.locator('.dashboard-vulnerability-card');
    for (const [status, label] of statuses) {
        await expect(overview.locator(`.dashboard-resolution-item[data-status="${status}"]`)).toContainText(label);
    }

    const main = await visit(page, 'vulnerabilities');
    for (const [index, [, label]] of statuses.entries()) {
        const row = main.getByRole('row').filter({ hasText: `演示记录 ${index + 1}` });
        await expect(row.getByText(label, { exact: true })).toBeVisible();
    }
    expect(mockApi.writes()).toEqual([]);
});

test('finding list preserves unknown codes and dashboard falls back to all statuses', async ({ page, mockApi }) => {
    const code = 'fixture_future_status';
    mockApi.respond('GET', '/api/vulnerabilities', { json: {
        vulnerabilities: [{ ...VULNERABILITY, id: 'fixture-future', title: '未知状态示例', status: code }], total: 1
    } });
    const main = await visit(page, 'vulnerabilities');
    const row = main.getByRole('row').filter({ hasText: '未知状态示例' });
    await expect(row.getByText(code, { exact: true })).toBeVisible();

    const dashboard = await visit(page, `dashboard?risk_status=${code}`);
    await expect(dashboard.locator('.dashboard-vulnerability-card').getByText('全部状态', { exact: true })).toBeVisible();
    expect(mockApi.calls('GET', '/api/vulnerabilities/stats').some(call => new URLSearchParams(call.query).get('status') === code)).toBe(false);
    expect(mockApi.writes()).toEqual([]);
});
