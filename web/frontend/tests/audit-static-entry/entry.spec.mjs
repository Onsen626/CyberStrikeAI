import { test, expect } from '@playwright/test';

for (const theme of ['light', 'dark']) {
    test(theme + ': published audit route shows library labels and read-only detail', async ({ page, context, baseURL }) => {
        const origin = new URL(baseURL).origin;
        const log = { id: 'library-return', message: '图书管理员核对还书登记', level: 'warning',
            category: '图书流通', result: '等待复核', actor: '阅览室管理员' };
        const session = { token: 'library-demo', expiresAt: '2099-01-01',
            user: { id: 'librarian', username: 'library' }, permissions: ['auth:self', 'audit:read'], roles: [] };
        const detail = '/api/audit/logs/' + log.id;
        const responses = {
            '/api/auth/validate': { ...session, expires_at: session.expiresAt },
            '/api/notifications/summary': { items: [] },
            '/api/audit/meta': { enabled: true, retention_days: 37 },
            '/api/audit/logs': { logs: [log], total: 1 },
            '/api/audit/summary': { total: 1 }, [detail]: { log }
        };
        const reads = [], blocked = [], errors = [];
        let devRuntime = false;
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
                if (url.pathname === '/static/app/@vite/client') devRuntime = true;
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
        const table = main.getByRole('table', { name: '日志审计' });
        const row = table.getByRole('row').filter({ hasText: log.message });
        async function visibleBadge(scope, text) {
            const badge = scope.locator('.cs-fluid-scope > span').filter({ hasText: text });
            await expect(badge).toBeVisible();
            await expect(badge).toHaveText(text);
            await expect(badge).toHaveCSS('height', '20px');
            await expect(badge).toHaveCSS('color', theme === 'dark' ? 'rgb(245, 245, 245)' : 'rgb(23, 23, 23)');
            await expect(badge).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        }
        await visibleBadge(row, log.result);
        await visibleBadge(row, log.category);
        await visibleBadge(row, log.level);
        await visibleBadge(main, /审计记录保留 37 天/);
        await row.getByText(log.message).click();
        const dialog = page.getByRole('dialog');
        await visibleBadge(dialog, log.result);
        await expect(dialog.getByText(log.actor)).toBeVisible();
        await expect(dialog.getByText(log.message)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeVisible();
        await dialog.getByRole('button', { name: '关闭', exact: true }).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(row).toBeVisible();
        // React StrictMode mounts the detail effect twice in the development server.
        expect(reads.filter(path => path === detail)).toHaveLength(devRuntime ? 2 : 1);
        expect(blocked).toEqual([]);
        expect(errors).toEqual([]);
    });
}
