import { expect, label, test, visit } from './fixtures.mjs';

const permissionWarning = /当前账号没有 asset:read 权限.*请联系管理员授权。/;
const reads = ['/api/assets', '/api/assets/stats'];
const allowed = ['/api/auth/validate', '/api/notifications/summary', ...reads];
async function open(page, mockApi, width, theme) {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme: theme });
    mockApi.respond('GET', reads[0], { json: { assets: [], total: 0 } });
    mockApi.respond('GET', reads[1], { json: { total: 0, protocols: [] } });
    await page.route('**/*', route => {
        const request = route.request(), { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.includes(pathname))) return route.fallback();
        mockApi.unexpected.push(request.method() + ' ' + pathname);
        return route.abort('blockedbyclient');
    });
    return visit(page, 'asset-overview');
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test.describe(`summary feedback at ${width}px ${theme}`, () => {
        test.describe('without read permission', () => {
            test.use({ appPermissions: ['auth:self', 'fofa:execute'] });
            test('announces the existing permission warning and keeps data hidden', async ({ page, mockApi }) => {
                const main = await open(page, mockApi, width, theme);
                const warning = main.getByText(permissionWarning);
                await expect(warning).toBeVisible();
                const banner = main.locator('.asset-overview-warning, .semi-banner').filter({ hasText: permissionWarning });
                await expect(banner).toHaveCount(1);
                const geometry = await banner.evaluate(el => {
                    const style = getComputedStyle(el), b = el.getBoundingClientRect();
                    return [Math.round(b.width), Math.round(b.height), style.backgroundColor, style.borderTopWidth];
                });
                console.log('permission geometry', theme, geometry);
                expect(geometry).toEqual(width === 1440
                    ? [1160, 44, 'rgb(255, 248, 234)', '0px']
                    : [358, 64, 'rgba(255, 174, 67, 0.2)', '0px']);
                await expect(banner.getByRole('button')).toHaveCount(0);
                await expect(main.getByRole('table')).toHaveCount(0);
                expect(mockApi.requests.filter(r => reads.includes(r.path))).toEqual([]);
                await expect(main.getByRole('alert').filter({ hasText: permissionWarning })).toBeVisible({ timeout: 800 });
                await expect(banner).toHaveClass(/asset-overview-warning/, { timeout: 800 });
            });
        });

        test.describe('empty data', () => {
            test.use({ appPermissions: ['auth:self', 'asset:read'] });
            test('keeps the protocol card empty message without an unlabeled progress row', async ({ page, mockApi }) => {
                const main = await open(page, mockApi, width, theme);
                const card = main.locator('.cs-section-card').filter({ has: page.getByText(label('assets.protocolDistribution'), { exact: true }) });
                const empty = card.getByText(label('common.noData'), { exact: true });
                await expect(empty).toBeVisible();
                await expect(card.getByRole('progressbar')).toHaveCount(0);
                const geometry = await empty.evaluate(el => {
                    const root = el.closest('.asset-overview-empty, .semi-empty');
                    const a = root.getBoundingClientRect(), b = el.getBoundingClientRect(), style = getComputedStyle(el);
                    return [Math.round(a.width), Math.round(a.height), Math.round(b.y - a.y),
                        style.fontSize, style.lineHeight, style.fontWeight];
                });
                console.log('empty geometry', theme, geometry);
                expect(geometry).toEqual([width === 1440 ? 337 : 324, 94, 48, '16px', '22px', '400']);
                expect(mockApi.writes()).toEqual([]);
                expect(new Set(mockApi.calls('GET', reads[1]).map(call => call.query))).toEqual(new Set(['?days=30']));
                await expect(card.getByRole('status')).toHaveText(label('common.noData'), { timeout: 800 });
            });
        });
    });
}
