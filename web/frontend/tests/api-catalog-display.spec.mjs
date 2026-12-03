import { expect, test, visit } from './fixtures.mjs';

const specPath = '/api/openapi/spec';
const longPath = '/library/catalog/' + 'reading-room-and-archive-'.repeat(9);
const methods = {
    GET: ['blue', '查看馆藏目录'],
    POST: ['green', '登记书目'],
    PUT: ['orange', '整理馆藏'],
    DELETE: ['red', '移除书目标记'],
    PATCH: ['violet', '修订馆藏说明'],
    HEAD: ['grey', '书目元信息'],
    OPTIONS: ['grey', '']
};
const spec = { openapi: '3.0.3', info: { title: '图书馆目录', description: '普通馆藏示例规范' },
    paths: {
        '/library/book': Object.fromEntries(Object.entries(methods).slice(1)
            .map(([method, [, summary]]) => [method.toLowerCase(), { summary, tags: ['books'] }])),
        [longPath]: { get: { description: methods.GET[1], tags: ['collections'] } }
    } };
test.use({ appPermissions: ['auth:self', 'openapi:read'] });

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test('catalog selection, method badges and empty detail in ' + theme, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        const allowed = ['/api/auth/validate', '/api/notifications/summary', specPath];
        await page.route('**/*', route => {
            const request = route.request();
            const path = new URL(request.url()).pathname;
            if (request.method() === 'GET' && (!path.startsWith('/api/') || allowed.includes(path))) return route.fallback();
            mockApi.unexpected.push(request.method() + ' ' + request.url());
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', specPath, { json: spec });
        const main = await visit(page, 'api-docs');
        const list = main.locator('.api-docs-list');
        const detail = main.locator('.api-docs-detail');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(main.getByText(spec.info.description, { exact: true })).toBeVisible();
        const titles = list.locator('.api-docs-group-title');
        await expect(titles).toHaveText(['books', 'collections']);
        const groupStyle = await titles.first().evaluate(el => {
            const css = getComputedStyle(el);
            return [css.fontSize, css.lineHeight, css.textTransform];
        });
        expect(groupStyle).toEqual(['11px', '20px', 'uppercase']);
        const rows = list.getByRole('button');
        await expect(rows).toHaveCount(Object.keys(methods).length);
        const migrations = [];
        async function checkBadge(scope, method, hue) {
            const badge = scope.locator('.semi-tag, .cs-fluid-scope > span').filter({ hasText: new RegExp('^' + method + '$') });
            await expect(badge).toHaveCSS('font-size', '12px');
            await expect(badge).toHaveCSS('line-height', '16px');
            await expect(badge).toHaveCSS('height', '20px');
            const colors = await badge.evaluate((el, hue) => {
                const probe = document.createElement('span');
                probe.style.color = 'rgb(var(--semi-' + hue + '-8))';
                probe.style.backgroundColor = 'rgba(var(--semi-' + hue + '-5), 0.15)';
                el.append(probe);
                const css = getComputedStyle(el), expected = getComputedStyle(probe);
                const pairs = [[css.color, expected.color], [css.backgroundColor, expected.backgroundColor]];
                probe.remove();
                return pairs;
            }, hue);
            for (const [actual, expected] of colors) expect(actual).toBe(expected);
            migrations.push(await badge.evaluate(el => el.parentElement.classList.contains('cs-fluid-scope')));
        }
        const long = list.getByText(longPath, { exact: true });
        await expect(long).toHaveCSS('text-overflow', 'ellipsis');
        expect(await long.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
        const detailHeading = detail.locator('.api-docs-detail-head');
        const summary = detail.locator('.api-docs-detail-head + p');
        let selected;
        for (const [method, [hue, text]] of Object.entries(methods)) {
            const row = rows.filter({ hasText: new RegExp('^' + method + '/') });
            await checkBadge(row, method, hue);
            if (method === 'GET') await row.press('Enter'); else await row.click();
            await expect(row).toHaveClass(/is-active/);
            if (selected) await expect(selected).not.toHaveClass(/is-active/);
            selected = row;
            await checkBadge(detailHeading, method, hue);
            await expect(detailHeading.locator('code')).toHaveText(method === 'GET' ? longPath : '/library/book');
            await expect(summary).toHaveText(text || '无说明');
            await expect(summary).toHaveCSS('font-size', '14px');
            await expect(summary).toHaveCSS('margin-top', '0px');
        }
        mockApi.respond('GET', specPath, { json: { ...spec, paths: {} } });
        await main.getByRole('button', { name: /重新加载$/ }).click();
        await expect(list.getByText('没有匹配的接口', { exact: true })).toBeVisible();
        await expect(detail.getByText('选择左侧接口查看详情', { exact: true })).toBeVisible();
        await expect(rows).toHaveCount(0);
        expect(mockApi.requests.every(r => r.method === 'GET' && allowed.includes(r.path))).toBe(true);
        expect(mockApi.calls('GET', specPath).length).toBeGreaterThanOrEqual(2);
        expect(migrations.every(Boolean)).toBe(true);
    });
}
