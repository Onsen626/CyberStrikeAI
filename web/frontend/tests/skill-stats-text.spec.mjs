import { expect, test, visit } from './fixtures.mjs';

const path = '/api/skills/stats';
const allowed = ['/api/auth/validate', '/api/notifications/summary', path];
const books = [
    { skill_name: '图书目录整理说明', total_calls: 4, failed_calls: 2, success_calls: 2, last_call_time: '2026-04-01 09:30' },
    { skill_name: '数字馆藏月份名称'.repeat(7), total_calls: 0 }
];
test.use({ appPermissions: ['auth:self', 'skills:read'] });

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`book statistics retain readable names and counts at ${width}px ${theme}`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.includes(pathname))) return route.fallback();
            mockApi.unexpected.push(request.method() + ' ' + pathname);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', path, { json: { stats: books, total_skills: 2, total_calls: 4, total_success: 2 } });
        const main = await visit(page, 'skills-monitor');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const table = main.getByRole('table', { name: '按技能统计' });
        const first = table.getByRole('row').filter({ hasText: books[0].skill_name });
        const second = table.getByRole('row').filter({ hasText: books[1].skill_name });
        const name = first.getByText(books[0].skill_name, { exact: true });
        const count = first.getByRole('cell').nth(3).getByText('2', { exact: true });
        await expect(first.getByRole('cell').nth(4)).toHaveText(books[0].last_call_time);
        await expect(second.getByRole('cell').nth(3)).toHaveText('0');
        await expect(second.getByRole('cell').nth(4)).toHaveText('—');
        await expect(main.getByRole('button', { name: /清空/ })).toHaveCount(0);
        for (const [text, weight, color] of [[name, '600', '--semi-color-text-0'], [count, '400', '--semi-color-danger']]) {
            await expect(text).toHaveCSS('font-size', '14px');
            await expect(text).toHaveCSS('line-height', '20px');
            await expect(text).toHaveCSS('font-weight', weight);
            expect(await text.evaluate((el, token) => {
                const probe = document.createElement('span');
                probe.style.color = `var(${token})`;
                el.after(probe);
                const matched = getComputedStyle(el).color === getComputedStyle(probe).color;
                probe.remove();
                return matched;
            }, color)).toBe(true);
            await expect.soft(text).toHaveClass(/skill-stat-text/, { timeout: 600 });
        }
        await expect(second.getByText(books[1].skill_name, { exact: true })).toBeVisible();
        expect(mockApi.writes()).toEqual([]);
        expect(mockApi.calls('GET', path).length).toBeGreaterThan(0);
    });
}
