import { expect, label, test, visit } from './fixtures.mjs';

const id = 'library-project';
const projectUrl = '/api/projects/' + id;
const allowed = ['/api/auth/validate', '/api/notifications/summary', '/api/projects', '/api/projects/dashboard-summary',
    projectUrl, projectUrl + '/stats'];
test.use({ appPermissions: ['auth:self', 'project:read'] });

for (const [width, theme, active] of [[1440, 'light', true], [390, 'dark', false]]) {
    test(`the library project summary retains typography and labels at ${width}px ${theme}`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.includes(pathname))) return route.fallback();
            mockApi.unexpected.push(request.method() + ' ' + pathname);
            return route.abort('blockedbyclient');
        });
        const record = { id, name: '图书编目计划', pinned: active, status: active ? 'active' : 'archived',
            description: active ? '春季目录整理\n包括阅览室书目' : '', updated_at: '2026-04-01T09:30:00Z' };
        mockApi.respond('GET', '/api/projects', { json: { projects: [record], total: 1 } });
        mockApi.respond('GET', '/api/projects/dashboard-summary', { json: {} });
        mockApi.respond('GET', projectUrl, { json: record });
        mockApi.respond('GET', projectUrl + '/stats', { json: {} });
        const main = await visit(page, `projects?id=${id}&tab=settings`);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const summary = main.locator('.project-detail-head-main');
        const heading = summary.getByRole('heading', { level: 4, name: record.name });
        await expect(heading).toHaveCSS('font-size', '20px');
        await expect(heading).toHaveCSS('line-height', '28px');
        await expect(heading).toHaveCSS('font-weight', '600');
        const status = summary.getByText(label(active ? 'projects.statusActive' : 'projects.statusArchived'), { exact: true });
        const pin = summary.getByText(label('projects.pinned', '置顶'), { exact: true });
        await expect(pin).toHaveCount(active ? 1 : 0);
        for (const [text, tone] of [[status, active ? 'green' : 'grey'], ...(active ? [[pin, 'blue']] : [])]) {
            const box = text.locator('xpath=ancestor-or-self::*[contains(concat(" ", normalize-space(@class), " "), " semi-tag ") or contains(concat(" ", normalize-space(@class), " "), " project-detail-badge ")][1]');
            await expect(box).toHaveCSS('height', '20px');
            await expect(box).toHaveCSS('font-size', '12px');
            const colorsMatch = await box.evaluate((el, tone) => {
                const sample = document.createElement('span');
                sample.style.color = `rgb(var(--semi-${tone}-8))`;
                sample.style.backgroundColor = `rgba(var(--semi-${tone}-5), 0.15)`;
                el.after(sample);
                const a = getComputedStyle(el), b = getComputedStyle(sample);
                const result = a.color === b.color && a.backgroundColor === b.backgroundColor;
                sample.remove();
                return result;
            }, tone);
            expect(colorsMatch).toBe(true);
            await expect.soft(box).toHaveClass(/project-detail-badge/, { timeout: 500 });
        }
        if (active) {
            const desc = summary.locator('.project-detail-desc');
            await expect(desc).toHaveCSS('white-space', 'pre-wrap');
            await expect(desc).toHaveCSS('max-height', '120px');
            await expect(desc).toHaveText(record.description, { useInnerText: true });
            const metrics = await desc.evaluate(el => {
                const css = getComputedStyle(el);
                return [css.fontSize, css.lineHeight, css.color];
            });
            console.log('description metrics:', metrics);
            expect(metrics).toEqual(['13px', '20px', 'rgb(70, 82, 105)']);
        } else {
            await expect(summary.getByText(label('projects.noProjectDescription'), { exact: true })).toBeVisible();
        }
        await expect(summary.locator('code')).toHaveText(id);
        expect(mockApi.writes()).toEqual([]);
    });
}
