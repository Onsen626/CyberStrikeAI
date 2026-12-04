import { expect, test, visit } from './fixtures.mjs';

const endpoint = '/api/knowledge/index';

test.describe('knowledge catalog writer', () => {
    test.use({ appPermissions: ['knowledge:read', 'knowledge:write'] });
    for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
        test(width + 'px ' + theme + ': secondary actions preserve names, keyboard order and request modes', async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 850 });
            await page.emulateMedia({ colorScheme: theme });
            mockApi.respond('POST', endpoint, { json: {} });
            const main = await visit(page, 'knowledge-management');
            const button = name => main.getByRole('button', { name, exact: true });
            const build = button('构建索引'), rebuild = button('全量重建');
            await button('刷新').focus();
            await page.keyboard.press('Tab');
            await expect(build).toBeFocused();
            await page.keyboard.press('Tab');
            await expect(rebuild).toBeFocused();
            await page.keyboard.press('Tab');
            await expect(button('新增知识')).toBeFocused();
            const foreground = await button('检索测试').evaluate(el => getComputedStyle(el).color);
            for (const control of [build, rebuild]) {
                expect(await control.evaluate(el => [el.offsetWidth, el.offsetHeight])).toEqual([80, 32]);
                await expect.soft(control).toHaveCSS('color', foreground, { timeout: 1000 });
            }
            await build.press('Enter');
            await expect.poll(() => mockApi.calls('POST', endpoint).length).toBe(1);
            await rebuild.press('Space');
            await expect.poll(() => mockApi.calls('POST', endpoint).length).toBe(2);
            expect(mockApi.writes().map(({ path, body }) => [path, body])).toEqual([[endpoint, {}], [endpoint, { full: true }]]);
        });
    }
});

test.describe('knowledge catalog reader', () => {
    test.use({ appPermissions: ['knowledge:read'] });
    test('read-only permissions hide both index controls', async ({ page, mockApi }) => {
        const main = await visit(page, 'knowledge-management');
        await expect(main.getByRole('button', { name: /^(构建索引|全量重建)$/ })).toHaveCount(0);
        await expect(main.getByRole('button', { name: '检索测试' })).toBeVisible();
        expect(mockApi.writes()).toEqual([]);
    });
});
