import { expect, label, test, visit } from './fixtures.mjs';

const endpoint = '/api/openapi/spec';
const paths = {
    '/library/a': { get: { tags: ['books'], summary: '馆藏条目',
        parameters: Array.from({ length: 50 }, (_, i) => ({ name: 'volume-' + i, description: '馆藏册号' })),
        requestBody: { description: '模拟馆藏目录说明' },
        responses: { 200: { description: '书目记录' } } } },
    '/library/b': { get: { tags: ['books'], summary: '登记目录',
        responses: { 200: { description: '第二份目录' } } } }
};

test.use({ appPermissions: ['auth:self', 'openapi:read'] });

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test('read-only reference tabs keep keyboard and scrolling in ' + theme, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        const allowed = ['/api/auth/validate', '/api/notifications/summary', endpoint];
        await page.route('**/*', route => {
            const req = route.request(), path = new URL(req.url()).pathname;
            if (req.method() === 'GET' && (!path.startsWith('/api/') || allowed.includes(path))) return route.fallback();
            mockApi.unexpected.push(req.method() + ' ' + req.url());
            return route.abort('blockedbyclient');
        });
        mockApi.fail('GET', endpoint, '模拟书目规范暂时不可读取');
        const main = await visit(page, 'api-docs');
        const detail = main.locator('.api-docs-detail');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const message = detail.getByText('模拟书目规范暂时不可读取', { exact: true });
        await expect(message).toBeVisible();
        await expect(message).toHaveCSS('font-size', '14px');
        await expect(message).toHaveCSS('line-height', '20px');
        const colors = await message.evaluate(el => {
            const probe = document.createElement('span');
            probe.style.color = 'var(--semi-color-danger)';
            el.append(probe);
            const result = [getComputedStyle(el).color, getComputedStyle(probe).color];
            probe.remove();
            return result;
        });
        expect(colors[0]).toBe(colors[1]);
        const isPlainMessage = await message.evaluate(el => !el.classList.contains('semi-typography'));
        mockApi.respond('GET', endpoint, { json: { openapi: '3.0.3', info: { title: '模拟图书馆规范' }, paths } });
        await main.getByRole('button', { name: /重新加载$/ }).press('Enter');
        await expect(message).toHaveCount(0);
        const list = detail.getByRole('tablist');
        const names = ['参数', '请求体', '响应'];
        const tabs = names.map(name => list.getByRole('tab', { name, exact: true }));
        const panel = index => detail.getByRole('tabpanel', { name: names[index], exact: true });
        await expect(list.getByRole('tab')).toHaveCount(3);
        async function selection(index) {
            for (const [i, tab] of tabs.entries()) await expect(tab).toHaveAttribute('aria-selected', String(i === index));
            await expect(panel(index)).toBeVisible();
            await expect(panel(index)).toHaveAttribute('id', await tabs[index].getAttribute('aria-controls'));
            await expect(detail.getByRole('tabpanel')).toHaveCount(1);
        }
        await selection(0);
        await tabs[0].focus();
        await page.keyboard.press('ArrowRight');
        await expect(tabs[1]).toBeFocused();
        await selection(0);
        await page.keyboard.press('Enter');
        await selection(1);
        await expect(panel(1).getByText('Request Body', { exact: true })).toBeVisible();
        await page.keyboard.press('Tab');
        await expect(panel(1)).toBeFocused();
        await expect(panel(1)).toHaveCSS('outline-style', 'solid');
        await tabs[1].focus();
        await page.keyboard.press('End');
        await expect(tabs[2]).toBeFocused();
        await selection(1);
        await page.keyboard.press('Space');
        await selection(2);
        await expect(panel(2).getByText('Responses', { exact: true })).toBeVisible();
        await page.keyboard.press('ArrowRight');
        await expect(tabs[0]).toBeFocused();
        await selection(2);
        await page.keyboard.press('ArrowLeft');
        await expect(tabs[2]).toBeFocused();
        await page.keyboard.press('Home');
        await expect(tabs[0]).toBeFocused();
        await page.keyboard.press('Enter');
        await selection(0);

        await panel(0).getByRole('button', { name: label('common.expand', '展开'), exact: true }).click();
        const json = panel(0).locator('pre');
        await expect(json).toBeVisible();
        const scrolled = await json.evaluate(el => { el.scrollTop = 100; return el.scrollTop; });
        expect(scrolled).toBe(100);
        await tabs[1].click();
        await selection(1);
        await tabs[0].click();
        await selection(0);
        await expect(json).toBeVisible();
        const restored = await json.evaluate(el => el.scrollTop);
        console.log('read-only scroll:', theme, restored);
        // Chromium can adjust the retained offset by one CSS pixel after relayout.
        expect(Math.abs(restored - scrolled)).toBeLessThanOrEqual(1);

        await tabs[2].click();
        await selection(2);
        await main.locator('.api-docs-list').getByRole('button').filter({ hasText: '/library/b' }).click();
        await selection(2);
        await expect(detail.locator('.api-docs-detail-head code')).toHaveText('/library/b');
        await expect(panel(2).locator('pre')).toHaveText(/第二份目录/);
        expect(mockApi.requests.every(r => r.method === 'GET' && allowed.includes(r.path))).toBe(true);
        expect(isPlainMessage).toBe(true);
        await expect(tabs[0]).toHaveAttribute('data-fluid-hover-index', '0');
    });
}
