import { test, expect } from '@playwright/test';

const records = ['success', 'failure', 'on-loan', null, 'FAILED', 'error'].map((result, i) => ({
    id: 'library-' + i, result, level: ['info', 'error', 'warning'][i % 3],
    category: 'library', action: 'catalog-review', actor: '图书管理员',
    resourceType: 'book', resourceId: 'library-reading-room-book-number-' + i,
    message: '图书馆目录记录 ' + i + '：' + '读书会书目。'.repeat(12)
}));

for (const theme of ['light', 'dark']) {
    test(theme + ': 审计结果、类别、保留天数与只读详情', async ({ page, baseURL }) => {
        const origin = new URL(baseURL).origin;
        const detail = '/api/audit/logs/' + records[2].id;
        const session = { token: 'library-example', expiresAt: '2099-01-01', permissions: ['audit:read'] };
        const responses = {
            '/api/auth/validate': session,
            '/api/audit/meta': { enabled: true, retention_days: 37 },
            '/api/audit/summary': { total: records.length },
            '/api/audit/logs': { total: records.length, logs: records },
            [detail]: { log: records[2] }
        };
        const blocked = [], reads = [];
        await page.addInitScript(s => localStorage.setItem('cyberstrike-auth', JSON.stringify(s)), session);
        await page.route('**/*', route => {
            const request = route.request(), url = new URL(request.url());
            if (url.origin === origin && request.method() === 'GET') {
                if (!url.pathname.startsWith('/api/')) return route.continue();
                if (Object.hasOwn(responses, url.pathname)) {
                    reads.push(url.pathname);
                    return route.fulfill({ json: responses[url.pathname] });
                }
            }
            blocked.push(request.method() + ' ' + url.href);
            return route.abort();
        });
        await page.goto('/static/app/tests/audit-dates/index.html');
        await page.evaluate(t => {
            document.documentElement.dataset.theme = t;
            document.body.setAttribute('theme-mode', t);
        }, theme);
        const rows = page.getByRole('table').getByRole('row');
        await expect(rows).toHaveCount(records.length + 1);
        const hues = { gray: 'var(--accent)', red: '#dc2625', green: '#17a34a', amber: '#f59e0c', blue: '#7c3aed' };
        async function badge(scope, name, tone) {
            const node = scope.locator('.cs-fluid-scope > span').filter({ hasText: name });
            await expect(node).toHaveText(name);
            await expect(node).toHaveCSS('height', '20px');
            await expect(node).toHaveCSS('color', theme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(24, 23, 27)');
            expect(await node.evaluate((el, hue) => {
                const probe = document.createElement('span');
                probe.style.backgroundColor = hue.startsWith('#') ? 'color-mix(in srgb, ' + hue + ' 15%, var(--background))' : hue;
                el.append(probe);
                const match = getComputedStyle(el).backgroundColor === getComputedStyle(probe).backgroundColor;
                probe.remove();
                return match;
            }, hues[tone])).toBe(true);
        }
        async function checkText(node, size, lineHeight, tone) {
            await expect(node).toHaveCSS('font-size', size);
            await expect(node).toHaveCSS('line-height', lineHeight);
            const expected = await node.evaluate((el, token) => {
                const probe = document.createElement('span');
                probe.style.color = 'var(--semi-color-text-' + token + ')';
                el.append(probe);
                const color = getComputedStyle(probe).color;
                probe.remove();
                return color;
            }, tone);
            await expect(node).toHaveCSS('color', expected);
        }
        const first = rows.nth(1);
        await checkText(first.getByText(records[0].message.slice(0, 68) + '…'), '14px', '20px', 0);
        await checkText(first.getByText(records[0].action), '14px', '20px', 2);
        const resource = first.getByText(records[0].resourceId.slice(0, 22) + '…');
        await resource.hover();
        await expect(page.getByText('book · ' + records[0].resourceId, { exact: true })).toBeVisible();
        const results = ['成功', '失败', 'on-loan', '—', 'FAILED', 'error'];
        for (const [i, item] of records.entries()) {
            const cells = rows.nth(i + 1).getByRole('cell');
            await expect(cells.nth(1)).toContainText(item.message.slice(0, 68) + '…');
            await expect(cells.nth(3)).toHaveText(item.action);
            await expect(cells.nth(6)).toHaveText(item.resourceId.slice(0, 22) + '…');
            if (item.level === 'info') await expect(cells.nth(1)).not.toContainText('info');
            else await badge(cells.nth(1), item.level, item.level === 'error' ? 'red' : 'amber');
            await badge(cells.nth(2), item.category, 'blue');
            await badge(cells.nth(4), results[i], ['green', 'red', 'gray', 'gray', 'red', 'red'][i]);
        }
        await badge(page, /审计记录保留 37 天/, 'gray');
        await rows.nth(3).getByRole('cell').nth(1).click();
        const drawer = page.getByRole('dialog');
        await badge(drawer, 'on-loan', 'gray');
        await expect(drawer.getByText(records[2].message, { exact: true })).toBeVisible();
        await checkText(drawer.getByText('说明', { exact: true }), '12px', '16px', 2);
        await checkText(drawer.getByText(records[2].message, { exact: true }), '14px', '20px', 0);
        await expect(drawer.getByText(records[2].actor)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(drawer).toBeVisible();
        await drawer.getByRole('button', { name: '关闭', exact: true }).press('Enter');
        await expect(drawer).toBeHidden();
        expect(reads.filter(path => path === detail)).toHaveLength(1);
        expect(blocked).toEqual([]);
    });
}
