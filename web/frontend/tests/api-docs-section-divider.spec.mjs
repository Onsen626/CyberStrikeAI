import { expect, test, visit } from './fixtures.mjs';

const spec = '/api/openapi/spec';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', spec]);
const library = {
    openapi: '3.0.3', info: { title: '图书馆参考手册' },
    paths: { '/library/catalog': { get: { summary: '馆藏目录', tags: ['目录'],
        parameters: [{ name: 'shelf', in: 'query', schema: { type: 'string' } }],
        responses: { 200: { description: '馆藏册号' } }
    } } }
};

test.use({ appPermissions: ['auth:self', 'openapi:read'] });

for (const [width, colorScheme, color] of [
    [1440, 'light', 'rgba(36, 55, 88, 0.1)'], [390, 'dark', 'rgba(167, 184, 215, 0.12)']
]) {
    test(`${width}px ${colorScheme}: the reference section boundary keeps its geometry without a focus stop`, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        await page.route('**/api/**', route => {
            const request = route.request();
            const { pathname } = new URL(request.url());
            if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
            mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', spec, { json: library });
        const main = await visit(page, 'api-docs');
        const detail = main.locator('.api-docs-detail');
        const section = detail.locator('.api-docs-try');
        await expect(detail.getByText('馆藏目录', { exact: true }).last()).toBeVisible();
        const title = section.getByText('在线调试', { exact: true });
        await expect(title).toBeVisible();
        const line = section.locator(':scope > :is(.semi-divider-horizontal, [data-slot="field-separator"])');
        await expect(line).toHaveCount(1);
        await page.evaluate(() => document.fonts.ready);
        const layout = await line.evaluate(el => {
            const box = el.getBoundingClientRect();
            const parent = el.parentElement.getBoundingClientRect();
            const next = el.nextElementSibling.getBoundingClientRect();
            const rootStyle = getComputedStyle(el);
            const inner = el.firstElementChild ? getComputedStyle(el.firstElementChild) : null;
            const round = n => Math.round(n * 100) / 100;
            return {
                gapBefore: round(box.y - parent.y), gapAfter: round(next.y - box.bottom),
                edge: [box.left - parent.left, box.right - parent.right].map(round), height: box.height,
                margin: [rootStyle.marginTop, rootStyle.marginBottom],
                stroke: inner ? [inner.height, inner.backgroundColor] : [rootStyle.borderBottomWidth, rootStyle.borderBottomColor]
            };
        });
        await info.attach('reference-divider-layout', { body: JSON.stringify(layout), contentType: 'application/json' });
        console.log('API reference divider', width, JSON.stringify(layout));
        expect(layout).toEqual({ gapBefore: 1, gapAfter: 11, edge: [0, 0], height: 1, margin: ['1px', '1px'], stroke: ['1px', color] });
        await expect(section.getByRole('separator')).toHaveCount(0);
        const field = section.getByRole('textbox', { name: '查询参数 shelf', exact: true });
        await field.focus();
        await page.keyboard.press('Shift+Tab');
        await expect(detail.getByRole('tabpanel').getByRole('button', { name: '展开', exact: true })).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(field).toBeFocused();
        expect(mockApi.requests.every(entry => entry.method === 'GET' && allowed.has(entry.path))).toBe(true);
        expect(mockApi.writes()).toEqual([]);
        await expect(line).toHaveAttribute('aria-hidden', 'true', { timeout: 1500 });
    });
}
