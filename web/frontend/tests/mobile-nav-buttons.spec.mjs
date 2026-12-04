import { expect, label, test, visit } from './fixtures.mjs';

const route = 'knowledge-management';
const allowed = new Set([
    '/api/auth/validate', '/api/notifications/summary', '/api/knowledge/items',
    '/api/knowledge/categories', '/api/knowledge/stats', '/api/knowledge/index-status'
]);
test.use({ appPermissions: ['auth:self', 'knowledge:read', 'mcp:read'], reducedMotion: 'reduce' });

for (const [lang, theme] of [['zh-CN', 'light'], ['zh-CN', 'dark'], ['ar-SA', 'light'], ['ar-SA', 'dark']]) {
    test(`mobile catalog navigation in ${lang}, ${theme}`, async ({ page, mockApi }, info) => {
        const blocked = [];
        await page.route('**/api/**', route => {
            const req = route.request(), path = new URL(req.url()).pathname;
            if (req.method() === 'GET' && allowed.has(path)) return route.fallback();
            blocked.push(req.method() + ' ' + path);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', '/api/knowledge/items', { json: {
            items: [{ id: 'library-poetry', title: '馆藏诗集', category: '图书目录', content: '馆藏书目。' }], total: 1
        } });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ colorScheme: theme });
        const main = await visit(page, route);
        if (lang === 'ar-SA') {
            await page.getByRole('button', { name: 'zh-CN', exact: true }).click();
            await page.getByRole('menuitemradio', { name: 'العربية', exact: true }).click();
        }
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar-SA' ? 'rtl' : 'ltr');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(main.getByText('馆藏诗集', { exact: true })).toBeVisible();
        await expect(page.getByRole('complementary')).toHaveCount(0);
        const trigger = page.getByRole('button', { name: lang === 'ar-SA' ? 'توسيع اللوحة' : label('common.expandPanel'), exact: true });
        await trigger.focus();
        await expect(trigger).toBeFocused();
        await page.keyboard.press('Enter');
        const drawer = page.getByRole('dialog', { name: '导航', exact: true });
        await expect(drawer).toBeVisible();
        await expect(drawer).toHaveCSS('width', '264px');
        await expect.poll(async () => {
            const box = await drawer.boundingBox();
            return Math.min(Math.abs(box.x), Math.abs(390 - box.x - box.width));
        }).toBeLessThan(0.5);
        const brand = drawer.getByRole('button', { name: 'Penny', exact: true });
        await expect(brand).toHaveClass(/cs-fluid-control/);
        await expect(trigger).toHaveClass(/cs-fluid-control/);
        const catalog = drawer.getByRole('button', { name: lang === 'ar-SA' ? 'إدارة المعرفة' : label('nav.knowledgeManagement'), exact: true });
        await expect(catalog).toHaveCount(0);
        await expect(drawer.getByRole('navigation')).toContainText('MCP');
        await expect(drawer.getByRole('button', { name: lang === 'ar-SA' ? 'إدارة الأصول' : label('nav.assets'), exact: true })).toHaveCount(0);
        const rowIcons = drawer.getByRole('navigation').getByRole('button', {name: 'MCP', exact: true}).locator('.dn-label-icon svg');
        const glyphs = await rowIcons.all();
        expect(glyphs.length).toBeGreaterThan(0);
        for (const glyph of glyphs) {
            await expect(glyph).toHaveCSS('width', '18px');
            await expect(glyph).toHaveCSS('stroke-width', '1.5px');
        }
        const geometry = {};
        for (const [key, locator] of [['trigger', trigger], ['brand', brand], ['logo', brand.locator('img')], ['triggerIcon', trigger.locator('svg')], ['sheet', drawer]]) {
            geometry[key] = await locator.boundingBox();
        }
        expect(geometry.trigger).toMatchObject({ width: 32, height: 32 });
        expect(geometry.brand).toMatchObject({ width: 264, height: 76 });
        expect(geometry.triggerIcon).toMatchObject({ width: 16, height: 16 });
        expect(geometry.logo.height).toBe(26);
        expect(geometry.logo.width).toBeCloseTo(26 * 1286 / 453, 1);
        expect(geometry.triggerIcon.y - geometry.trigger.y).toBe(8);
        expect(geometry.logo.y - geometry.brand.y).toBe(25);
        await info.attach('mobile-nav-layout', { body: JSON.stringify(geometry), contentType: 'application/json' });
        await info.attach('mobile-nav-colors', { body: JSON.stringify({
            trigger: await trigger.evaluate(el => getComputedStyle(el).color),
            drawer: await drawer.evaluate(el => getComputedStyle(el).backgroundColor)
        }), contentType: 'application/json' });
        // Observe real pointer and keyboard activation without running the
        // brand's homepage navigation in this knowledge-only browser session.
        await brand.evaluate(el => el.addEventListener('click', event => {
            const clicks = Number(el.dataset.testClickCount ?? 0);
            el.dataset.testClickCount = String(clicks + 1);
            el.dataset.testClickSource = event.detail === 0 ? 'key' : 'pointer';
            event.stopPropagation();
        }));
        await brand.press('Space');
        await expect(brand).toHaveAttribute('data-test-click-count', '1');
        await expect(brand).toHaveAttribute('data-test-click-source', 'key');
        await brand.click();
        await expect(brand).toHaveAttribute('data-test-click-count', '2');
        await expect(brand).toHaveAttribute('data-test-click-source', 'pointer');
        await expect(page).toHaveURL(/#\/knowledge-management$/);
        await page.mouse.click(geometry.sheet.x < 1 ? 389 : 1, 830);
        await expect(drawer).toBeHidden();
        await trigger.click();
        await expect(drawer).toBeVisible();
        await expect(catalog).toHaveCount(0);
        expect(blocked).toEqual([]);
        expect(mockApi.requests.every(r => r.method === 'GET' && allowed.has(r.path))).toBe(true);
        expect(mockApi.writes()).toEqual([]);
    });
}
