import { test, expect } from '@playwright/test';

for (const theme of ['light', 'dark']) {
    test(theme + ': published audit bookmark opens basic settings with the existing permission notice', async ({ page, context, baseURL }) => {
        const origin = new URL(baseURL).origin;
        const session = { token: 'library-demo', expiresAt: '2099-01-01',
            user: { id: 'librarian', username: 'library' }, permissions: ['auth:self', 'audit:read'], roles: [] };
        const responses = {
            '/api/auth/validate': { ...session, expires_at: session.expiresAt },
            '/api/notifications/summary': { items: [] }
        };
        const reads = [], blocked = [], errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await context.routeWebSocket('**/*', socket => {
            const url = new URL(socket.url());
            if (url.origin === origin.replace('http:', 'ws:') && url.pathname === '/static/app/') return;
            blocked.push(url.href);
            socket.close();
        });
        await context.route('**/*', route => {
            const req = route.request(), url = new URL(req.url());
            if (url.origin === origin && req.method() === 'GET') {
                if (Object.hasOwn(responses, url.pathname)) {
                    reads.push(url.pathname);
                    return route.fulfill({ json: responses[url.pathname] });
                }
                if (url.pathname.startsWith('/static/')) return route.continue();
            }
            blocked.push(req.method() + ' ' + url.href);
            return route.abort('blockedbyclient');
        });
        await page.emulateMedia({ colorScheme: theme });
        await context.addInitScript(s => {
            localStorage.setItem('csai_lang', 'zh-CN');
            localStorage.setItem('cyberstrike-theme', 'system');
            localStorage.setItem('cyberstrike-auth', JSON.stringify(s));
        }, session);
        await page.goto('/static/app/#/settings?section=audit');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const main = page.locator('#main-content');
        await expect(page).toHaveURL(/section=basic$/);
        await expect(main.getByRole('tabpanel').getByRole('alert')).toContainText('config:read');
        await expect(main.getByRole('tab')).toHaveCount(2);
        expect(reads).toContain('/api/auth/validate');
        expect(blocked).toEqual([]);
        expect(errors).toEqual([]);
    });
}
