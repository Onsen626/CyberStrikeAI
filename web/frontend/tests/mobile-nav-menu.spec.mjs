import { readFileSync } from 'node:fs';
import { expect, test, visit } from './fixtures.mjs';

const allowed = new Set([
    '/api/auth/validate', '/api/notifications/summary', '/api/knowledge/items',
    '/api/knowledge/categories', '/api/knowledge/stats', '/api/knowledge/index-status', '/api/knowledge/retrieval-logs'
]);
const resource = lang => JSON.parse(readFileSync(new URL('../../static/i18n/' + lang + '.json', import.meta.url)));
const chinese = resource('zh-CN');
const english = resource('en-US');

for (const [language, theme, extras] of [['zh-CN', 'light', []], ['ar-SA', 'dark', ['asset:read']]]) {
    test.describe(language + ' ' + theme, () => {
        test.use({ appPermissions: ['auth:self', 'knowledge:read', ...extras], reducedMotion: 'reduce' });
        test('catalog navigation preserves order, geometry, keyboard and scroll', async ({ page, mockApi }) => {
            const localized = resource(language);
            const get = (group, key) => localized[group]?.[key] ?? chinese[group]?.[key] ?? english[group]?.[key];
            const nav = key => (key === 'apiDocs' ? get('apiDocs', 'title') : get('nav', key)) ?? ({
                deepAssessments: '深度测评',
                groupWorkspace: '工作台', groupOperations: '安全作业',
                groupCapabilities: '能力中心', groupPlatform: '平台管理'
            })[key];
            if (language === 'ar-SA') await page.addInitScript(() => {
                const read = Storage.prototype.getItem;
                Storage.prototype.getItem = function (key) {
                    return key === 'csai_lang' ? 'ar-SA' : read.call(this, key);
                };
            });
            await page.setViewportSize({ width: 390, height: 540 });
            await page.emulateMedia({ colorScheme: theme });
            await page.route('**/api/**', route => {
                const request = route.request(), path = new URL(request.url()).pathname;
                if (request.method() === 'GET' && allowed.has(path)) return route.fallback();
                mockApi.unexpected.push('Blocked ' + request.method() + ' ' + path);
                return route.abort();
            });
            mockApi.respond('GET', '/api/knowledge/items', { json: { total: 1, items: [{ id: 'catalog-book', title: '河岸藏书' }] } });
            mockApi.respond('GET', '/api/knowledge/retrieval-logs', { json: { logs: [{ id: 'lookup-book', query: '地方志书目' }] } });

            const main = await visit(page, 'knowledge-management');
            await expect(main.getByRole('cell', { name: '河岸藏书' })).toBeVisible();
            await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar-SA' ? 'rtl' : 'ltr');
            const trigger = page.getByRole('button', { name: get('common', 'expandPanel'), exact: true });
            const drawer = page.getByRole('dialog', { name: nav('navigation') || '导航', exact: true });
            const entry = (name, root = drawer) => root.getByRole('menuitem', { name, exact: true })
                .or(root.getByRole('button', { name, exact: true }));
            const knowledge = entry(nav('knowledge'));
            const lookup = entry(nav('knowledgeRetrievalLogs'));
            const catalog = entry(nav('knowledgeManagement'));
            await trigger.press('Enter');
            await expect(drawer).toBeVisible();
            await expect(drawer).toHaveCSS('width', '264px');
            const groups = ['groupWorkspace', 'groupOperations', 'groupCapabilities', 'groupPlatform'].map(nav);
            const scroll = drawer.locator('.cs-nav-scroll');
            const sections = scroll.locator(':scope > section');
            await expect(sections).toHaveCount(4);
            for (const [i, name] of groups.entries()) await expect(sections.nth(i)).toHaveAccessibleName(name);
            const visibleNames = await sections.evaluateAll(nodes => nodes.map(section =>
                [...section.querySelectorAll('[role="menuitem"], [role="button"], button')].filter(node => node.getClientRects().length).map(node =>
                    (node.getAttribute('aria-label') || node.innerText).trim()
                )
            ));
            const names = [
                ['dashboard', 'chat', 'deepAssessments'],
                ['projects', ...(extras.includes('asset:read') ? ['assets'] : []),
                    'vulnerabilities', 'tasks', 'workflows', 'webshell', 'c2', 'chatFiles'],
                ['mcp', 'knowledge', 'knowledgeRetrievalLogs', 'knowledgeManagement', 'skills', 'agents', 'roles'],
                ['platformRbac', 'settings', 'apiDocs']
            ];
            expect(visibleNames).toEqual(names.map(group => group.map(key => ({
                c2: 'C2', mcp: 'MCP'
            })[key] ?? nav(key))));
            await expect(entry(nav('assets'))).toHaveCount(extras.includes('asset:read') ? 1 : 0);
            await expect(knowledge).toHaveAttribute('aria-expanded', 'true');
            await expect(catalog).toHaveCSS('font-weight', '600');
            const bounds = (el, container) => el.evaluate((node, kind) => {
                const r = node.getBoundingClientRect(), origin = node.closest(kind).getBoundingClientRect();
                return [r.x - origin.x, r.y - origin.y,r.width,r.height].map(Math.round);
            }, container);
            const rtl = language === 'ar-SA';
            for (const [i, element] of [entry(nav('dashboard')), knowledge, lookup, catalog].entries()) {
                const text = element.locator('.semi-navigation-item-text, .dn-label-text').filter({ visible: true }).first();
                expect(await bounds(element, 'section')).toEqual([12, [38,80,127,166][i], 240, 36]);
                const [x, y, width, height] = await bounds(text, 'section');
                expect([rtl ? 264 - x - width : x, y, height]).toEqual([
                    (rtl ? [66,66,64,64] : [54,54,52,52])[i], [46,88,135,174][i], 20
                ]);
            }
            expect(await sections.evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().height))))
                .toEqual([152, extras.includes('asset:read') ? 353 : 311, 328, 152]);
            const canScroll = () => scroll.evaluate(el => el.scrollHeight > el.clientHeight);
            expect(await canScroll()).toBe(true);
            await scroll.hover({ position: { x: 110, y: 150 } });
            await page.mouse.wheel(0, 1500);
            await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
            await expect(sections.last()).toBeInViewport();
            await expect(main.getByRole('cell', { name: '河岸藏书' })).toBeVisible();

            await scroll.evaluate(el => { el.scrollTop = 0; });
            await knowledge.evaluate(el => el.focus({ preventScroll: true }));
            await page.keyboard.press('Space');
            await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
            await expect(knowledge).toHaveAttribute('aria-expanded', 'true');
            await knowledge.press(language === 'ar-SA' ? 'ArrowLeft' : 'ArrowRight');
            await expect(knowledge).toBeFocused();
            await expect(knowledge).toHaveAttribute('aria-expanded', 'true');
            await knowledge.press('Enter');
            await expect(knowledge).toHaveAttribute('aria-expanded', 'false');
            await expect(lookup).toBeHidden();
            await knowledge.press('Enter');
            await expect(knowledge).toHaveAttribute('aria-expanded', 'true');
            await knowledge.press('Tab');
            await expect(lookup).toBeFocused();
            await lookup.press('Space');
            await expect(page).toHaveURL(/#\/knowledge-management$/);
            expect(mockApi.calls('GET', '/api/knowledge/retrieval-logs')).toHaveLength(0);
            await lookup.press('Enter');
            await expect(page).toHaveURL(/#\/knowledge-retrieval-logs$/);
            await expect(drawer).toBeHidden();
            await expect(main.getByText('地方志书目', { exact: true })).toBeVisible();
            await page.reload();
            await expect(main.getByText('地方志书目', { exact: true })).toBeVisible();
            await trigger.press('Enter');
            await expect(knowledge).toHaveAttribute('aria-expanded', 'true');
            await expect(lookup).toHaveCSS('font-weight', '600');
            await expect(catalog).not.toHaveCSS('font-weight', '600');
            expect(mockApi.writes()).toEqual([]);
        });
    });
}
