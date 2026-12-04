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
            expect(metrics).toEqual(['13px', '20px', 'rgb(54, 52, 60)']);
        } else {
            await expect(summary.getByText(label('projects.noProjectDescription'), { exact: true })).toBeVisible();
        }
        await expect(summary.locator('code')).toHaveText(id);
        expect(mockApi.writes()).toEqual([]);
    });
}

test.describe('project read-only buttons', () => {
    test.use({ appPermissions: ['auth:self', 'project:read', 'asset:read'] });
    for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
        test(width + 'px ' + theme + ' directory navigation and record footer', async ({ page, mockApi }) => {
            const project = { id: 'library&edition=2', name: '地方志目录', status: 'active' };
            const entry = { id: 'book-1', fact_key: 'catalog.edition', summary: '馆藏版本说明', body: '阅览室藏本' };
            const base = '/api/projects/' + project.id;
            mockApi.respond('GET', '/api/projects', { json: { projects: [project], total: 1 } });
            mockApi.respond('GET', '/api/projects/dashboard-summary', { json: {} });
            mockApi.respond('GET', base, { json: project });
            mockApi.respond('GET', base + '/stats', { json: {} });
            mockApi.respond('GET', base + '/facts', (_, url) => ({ json: url.searchParams.has('fact_key') ? entry : [entry] }));
            await page.setViewportSize({ width, height: 850 });
            await page.emulateMedia({ colorScheme: theme });
            const main = await visit(page, 'projects?id=' + encodeURIComponent(project.id) + '&tab=facts');
            const nav = main.locator('.project-detail-head').getByRole('button', { name: label('assets.projectAssets'), exact: true });
            const opener = main.getByRole('button', { name: entry.summary, exact: true });
            const drawer = page.getByRole('dialog', { name: label('projects.factDetails'), exact: true });
            const close = drawer.locator('.cs-fluid-drawer-footer').getByRole('button', { name: label('common.close'), exact: true });
            await page.evaluate(() => {
                window.directoryRoutes = [];
                for (const method of ['pushState', 'replaceState']) {
                    const original = history[method];
                    history[method] = function (state, title, url) {
                        if (url != null) {
                            window.directoryRoutes.push(new URL(url, location.href).hash);
                            return;
                        }
                        return original.apply(this, arguments);
                    };
                }
            });
            async function checkSize(button, expectedWidth) {
                await expect(button).toHaveCSS('height', '32px');
                await expect(button).toHaveCSS('width', expectedWidth);
                await expect(button).toHaveCSS('padding-inline-start', '12px');
                await expect(button).toHaveCSS('color', theme === 'light' ? 'rgb(124, 58, 237)' : 'rgb(255, 255, 255)');
            }
            await checkSize(nav, '80px');
            await nav.focus();
            await page.keyboard.press('Tab');
            await expect(main.locator('.project-detail-head').getByRole('button', { name: /刷新$/ })).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(nav).toBeFocused();
            const routes = [];
            for (const action of ['Enter', 'Space', 'click']) {
                if (action === 'click') await nav.click(); else await nav.press(action);
                routes.push('#/asset-library?project_id=library%26edition%3D2');
                expect(await page.evaluate(() => window.directoryRoutes)).toEqual(routes);
                await opener.press('Enter');
                await expect(drawer.getByText(entry.body, { exact: true })).toBeVisible();
                if (action === 'Enter') {
                    await checkSize(close, '52px');
                    await expect.soft(close).toHaveClass(/cs-fluid-control/, { timeout: 300 });
                }
                if (action === 'click') await close.click(); else await close.press(action);
                await expect(drawer).toBeHidden();
                await expect(opener).toBeFocused();
            }
            expect(mockApi.writes()).toEqual([]);
            await expect(nav).toHaveClass(/cs-fluid-control/, { timeout: 300 });
        });
    }
});
