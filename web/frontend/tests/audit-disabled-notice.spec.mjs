import { visitSectionFixture } from './retired-section.mjs';
import { expect, label, test } from './fixtures.mjs';

const paths = ['/api/audit/meta', '/api/audit/summary', '/api/audit/logs'];
const message = '书目权限例行核对';
const warning = label('settingsAudit.disabledHint');
test.use({ appPermissions: ['auth:self', 'audit:read'] });

for (const [width, theme, enabled] of [[1440, 'light', false], [390, 'dark', false], [390, 'dark', true]]) {
    test(`the audit history and its notice stay separate at ${width}px, ${theme}, enabled=${enabled}`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        const allowed = [...paths, '/api/auth/validate', '/api/notifications/summary'];
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.includes(pathname))) return route.fallback();
            mockApi.unexpected.push(request.method() + ' ' + pathname);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', paths[0], { json: { enabled, retention_days: 7 } });
        mockApi.respond('GET', paths[1], { json: { total: 1, failures: 0 } });
        mockApi.respond('GET', paths[2], { json: { total: 1, logs: [{ id: 'book-audit', message, actor: '图书管理员' }] } });
        const main = await visitSectionFixture(page, 'audit');
        await expect(main.getByRole('row').filter({ hasText: message })).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const notice = main.getByRole('alert').filter({ hasText: warning });
        if (enabled) {
            await expect(notice).toHaveCount(0);
        } else {
            await expect(notice).toBeVisible();
            await expect(notice).toHaveText(warning);
            await expect(notice.getByRole('button')).toHaveCount(0);
            const geometry = await notice.evaluate(el => {
                const bounds = el.getBoundingClientRect(), style = getComputedStyle(el);
                return [Math.round(bounds.width), Math.round(bounds.height), style.backgroundColor];
            });
            console.log('audit warning geometry', width, theme, geometry);
            expect(geometry).toEqual(width === 1440 ? [970, 44, 'rgb(255, 248, 234)'] : [358, 44, 'rgba(255, 174, 67, 0.2)']);
            await expect.soft(notice).toHaveClass(/cs-readonly-warning/, { timeout: 600 });
        }
        expect(mockApi.writes()).toEqual([]);
        for (const path of paths) expect(mockApi.calls('GET', path).length).toBeGreaterThan(0);
    });
}
