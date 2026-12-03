import { test, expect, visit, label, READ_PERMISSIONS } from './fixtures.mjs';

test.use({ appPermissions: READ_PERMISSIONS, reducedMotion: 'reduce' });

for (const theme of ['light', 'dark']) {
    test.describe(theme, () => {
        test.use({ colorScheme: theme });
        test('asset overview preserves the section heading and its supporting text', async ({ page, mockApi }) => {
            const main = await visit(page, 'asset-overview');
            const card = main.locator('.cs-section-card').filter({ hasText: '按已识别服务查看资产暴露构成' });
            await expect(page.locator('body')).toHaveAttribute('theme-mode', theme);
            await expect(card.getByText('协议分布', { exact: true })).toBeVisible();
            const description = card.locator('.cs-section-desc');
            await expect(description).toBeVisible();
            await expect(description).toHaveText('按已识别服务查看资产暴露构成');
            await expect(description).toHaveCSS('margin-bottom', '12px');
            await expectCardText(description, theme);
            await expect(description).toHaveAttribute('data-slot', 'card-description');
            const total = main.locator('.cs-stat-card-static').filter({ hasText: label('assets.totalAssets', '资产总数') });
            await expectCardText(total.locator('.cs-stat-label'), theme);
            await expect(total.locator('.cs-stat-value')).toHaveText('0');
            await expect(total.getByRole('button')).toHaveCount(0);
            expect(mockApi.writes()).toEqual([]);
        });

        test('dashboard keeps its loading placeholder, missing metric and keyboard destination', async ({ page, mockApi }) => {
            let release;
            const pending = new Promise(resolve => { release = resolve; });
            mockApi.respond('GET', '/api/monitor/stats', async () => {
                await pending;
                return { json: { summary: {} } };
            });
            const metric = page.getByRole('button', { name: label('dashboard.successRate', '执行成功率'), exact: true });
            try {
                await page.goto('/static/app/#/dashboard');
                await expect(metric.locator('.cs-stat-skeleton')).toBeVisible();
                await expect(metric.locator('.cs-stat-skeleton')).toHaveCSS('animation-name', 'none');
                await expect(metric.getByText('正在刷新数据')).toBeVisible();
            } finally { release(); }
            await expect(metric.locator('.cs-stat-value')).toHaveText('—');
            await expect(metric.locator('.cs-stat-detail')).toHaveText('执行结果暂不可用');
            await expectCardText(metric.locator('.cs-stat-label'), theme);
            await expect(page.locator('.dashboard-vulnerability-card').getByRole('link', { name: /查看全部/ }).first()).toHaveAttribute('href', /vulnerabilities/);
            await metric.focus();
            await metric.press('Enter');
            await expect(page).toHaveURL(/#\/mcp-monitor/);
            expect(mockApi.writes()).toEqual([]);
        });
    });
}

async function expectCardText(node, theme) {
    await expect(node).toBeVisible();
    await expect(node).toHaveCSS('font-size', '12px');
    await expect(node).toHaveCSS('line-height', '20px');
    await expect(node).toHaveCSS('font-weight', '400');
    await expect(node).toHaveCSS('color', theme === 'dark' ? 'rgb(146, 159, 181)' : 'rgb(115, 127, 147)');
    await expect(node).toHaveCSS('font-family', /^"Inter Variable"/);
}
