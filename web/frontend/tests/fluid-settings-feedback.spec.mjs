import { sectionFixtureUrl, visitSectionFixture } from './retired-section.mjs';
import { test, expect, label, READ_PERMISSIONS } from './fixtures.mjs';

const path = '/api/usage/tokens';
for (const theme of ['light', 'dark']) {
    test.describe(theme, () => {
        test.use({ colorScheme: theme, reducedMotion: 'reduce', appPermissions: READ_PERMISSIONS });

        test('delayed usage has one announced loading message and three decorative lines', async ({ page, mockApi }) => {
            let release;
            const pending = new Promise(resolve => { release = resolve; });
            mockApi.respond('GET', path, async () => {
                await pending;
                return { json: { summary: { totalTokens: 345 }, today: {}, byDay: [], byModel: [], recent: [] } };
            });
            const root = page.locator('.settings-loading-block');
            try {
                await page.goto(sectionFixtureUrl('token-usage'));
                await expect(root).toBeVisible();
                await expect(page.locator('body')).toHaveAttribute('theme-mode', theme);
                const status = page.getByRole('status', { name: label('common.loading', '加载中…'), exact: true });
                await expect(status.and(root)).toBeVisible();
                const lines = root.locator('[data-slot="skeleton"]');
                await expect(lines).toHaveCount(3);
                for (const line of await lines.all()) {
                    await expect(line).toHaveAttribute('aria-hidden', 'true');
                    await expect(line).toHaveCSS('height', '16px');
                    await expect(line).toHaveCSS('background-color', theme === 'dark'
                        ? 'rgb(47, 45, 54)' : 'rgb(233, 231, 238)');
                    await expect(line).toHaveCSS('animation-name', 'none');
                }
                const rects = await lines.evaluateAll(nodes => nodes.map(el => {
                    const { width, y } = el.getBoundingClientRect();
                    return { width, y };
                }));
                expect(rects[1].width).toBe(rects[0].width);
                expect(rects[2].width / rects[0].width).toBeCloseTo(0.6, 3);
                expect(rects[2].y - rects[1].y).toBe(26);
            } finally { release(); }
            await expect(page.locator('.settings-page .cs-stat-value').first()).toHaveText('345');
            await expect(root).toHaveCount(0);
            expect(mockApi.writes()).toEqual([]);
        });

        test('appearance hint retains its preference and legible theme color', async ({ page, mockApi }) => {
            const main = await visitSectionFixture(page, 'appearance');
            const hint = main.getByText('preference = system', { exact: true });
            await expect(hint).toBeVisible();
            await expect(hint).toHaveCSS('font-size', '12px');
            await expect(hint).toHaveCSS('line-height', '19.2px');
            await expect(hint).toHaveCSS('color', theme === 'dark' ? 'rgb(161, 161, 170)' : 'rgb(89, 86, 96)');
            await expect(hint).toHaveCSS('font-family', /^"Inter Variable"/);
            expect(mockApi.writes()).toEqual([]);
        });

        test.describe('no usage permission', () => {
            test.use({ appPermissions: READ_PERMISSIONS.filter(p => !['dashboard:read', 'chat:read'].includes(p)) });
            test('permission warning announces original text and makes no usage request', async ({ page, mockApi }) => {
                const main = await visitSectionFixture(page, 'token-usage');
                const alert = main.getByRole('alert').filter({ hasText: 'dashboard:read' });
                await expect(alert).toHaveText('当前账号缺少 dashboard:read 权限，无法' + label('settings.nav.tokenUsage', '读取 Token 用量') + '。');
                await expect(alert).toHaveAttribute('data-status', 'warning');
                if (theme === 'light') {
                    await expect(alert).toHaveCSS('background-color', 'rgb(255, 248, 234)');
                    await expect(alert).toHaveCSS('border-top-color', 'rgb(245, 158, 12)');
                }
                await expect(alert.getByRole('button')).toHaveCount(0);
                expect(mockApi.calls('GET', path)).toEqual([]);
                expect(mockApi.writes()).toEqual([]);
            });
        });
    });
}
