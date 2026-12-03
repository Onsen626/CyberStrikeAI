import { test, expect, visit, READ_PERMISSIONS } from './fixtures.mjs';

const line = 'reading-list-'.repeat(40);
const items = [{ title: '五月书单', shelf: line }];
const content = [
    '# 阅读指南', '## 每周书目', '正文第一行\n正文第二行，编号 `A01`。',
    '~~上月书单~~', '[查阅检索历史](#/knowledge-retrieval-logs)',
    '```text\n' + line + '\n```'
].join('\n\n');

async function checkScroll(node) {
    const dimensions = await node.evaluate(el => {
        el.scrollLeft = 60;
        const rect = el.getBoundingClientRect();
        return { offset: el.scrollLeft, left: rect.left, right: rect.right, viewport: innerWidth };
    });
    expect(dimensions.offset).toBeGreaterThan(0);
    expect(dimensions.left).toBeGreaterThanOrEqual(0);
    expect(dimensions.right).toBeLessThanOrEqual(dimensions.viewport);
}

for (const width of [390, 1440]) {
    for (const theme of ['light', 'dark']) {
        test.describe(`${width}px ${theme}`, () => {
            test.use({ viewport: { width, height: 900 }, colorScheme: theme, appPermissions: READ_PERMISSIONS });

            test('knowledge document preserves rich text, local links and scrollable code', async ({ page, mockApi }) => {
                mockApi.respond('GET', '/api/knowledge/items', { json: {
                    total: 1, items: [{ id: 'reading', title: '图书馆手册', category: '文档', content }]
                } });
                const main = await visit(page, 'knowledge-management');
                await main.getByRole('row').filter({ hasText: '图书馆手册' }).getByRole('button', { name: '查看' }).click();
                const doc = page.getByRole('dialog', { name: '图书馆手册' }).locator('.cs-markdown');
                await expect(page.locator('body')).toHaveAttribute('theme-mode', theme);
                await expect(doc.getByRole('heading', { level: 1, name: '阅读指南' })).toBeVisible();
                await expect(doc.getByRole('heading', { level: 2, name: '每周书目' })).toBeVisible();
                const paragraph = doc.locator('p').filter({ hasText: '正文第一行' });
                await expect(paragraph).toHaveText('正文第一行正文第二行，编号 A01。');
                await expect(paragraph.locator('br')).toHaveCount(1);
                await expect(paragraph.locator('code')).toHaveCSS('font-family', /^"Geist Mono"/);
                await expect(doc.locator('del')).toHaveText('上月书单');
                const link = doc.getByRole('link', { name: '查阅检索历史' });
                await expect(link).toHaveAttribute('href', '#/knowledge-retrieval-logs');
                await link.focus();
                await expect(link).toBeFocused();
                await expect(doc.locator('pre code')).toHaveText(line);
                await checkScroll(doc.locator('pre'));
                await expect(doc.locator('h1')).toHaveCSS('font-size', '26px');
                await expect(doc.locator('h2')).toHaveCSS('font-size', '19.5px');
                await expect(paragraph).toHaveCSS('font-size', '13px');
                await expect(paragraph).toHaveCSS('font-family', /^"Inter Variable"/);
                await expect(paragraph).toHaveCSS('color', theme === 'dark' ? 'rgb(245, 245, 245)' : 'rgb(23, 23, 23)');
                await link.press('Enter');
                await expect(page).toHaveURL(/#\/knowledge-retrieval-logs$/);
                expect(mockApi.writes()).toEqual([]);
            });

            test('retrieval record preserves JSON text, horizontal scroll, collapse and copy', async ({ page, mockApi }) => {
                mockApi.respond('GET', '/api/knowledge/retrieval-logs', { json: {
                    logs: [{ id: 'reading-log', query: '查询五月书单', retrievedItems: items }]
                } });
                const main = await visit(page, 'knowledge-retrieval-logs');
                await main.getByRole('button', { name: '查询五月书单' }).click();
                const viewer = page.getByRole('dialog', { name: '检索日志详情' }).locator('.cs-json-viewer');
                await expect(page.locator('body')).toHaveAttribute('theme-mode', theme);
                const title = viewer.getByText('命中知识项', { exact: true });
                await expect(title).toBeVisible();
                await expect(title).toHaveCSS('font-size', '14px');
                await expect(title).toHaveCSS('font-weight', '600');
                await expect(title).toHaveCSS('line-height', '20px');
                await expect(title).toHaveCSS('color', theme === 'dark' ? 'rgb(232, 237, 246)' : 'rgb(25, 36, 56)');
                await expect(title).toHaveCSS('font-family', /^"Inter Variable"/);
                await expect(title).toHaveCSS('font-variation-settings', '"opsz" 18, "wght" 550');
                const body = viewer.locator('pre');
                const text = JSON.stringify(items, null, 2);
                expect(await body.textContent()).toBe(text);
                await expect(body).toHaveCSS('font-family', /^"Geist Mono"/);
                await checkScroll(body);
                await viewer.getByRole('button', { name: '收起' }).press('Enter');
                await expect(body).toBeHidden();
                const expand = viewer.getByRole('button', { name: '展开' });
                await expect(expand).toHaveAttribute('aria-expanded', 'false');
                await expand.press('Enter');
                await expect(body).toBeVisible();
                // Keep the user's system clipboard intact while observing the browser API call.
                await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
                    value: { writeText: async value => { window.copiedDocumentText = value; } }
                }));
                await viewer.getByRole('button', { name: '复制' }).click();
                await expect.poll(() => page.evaluate(() => window.copiedDocumentText)).toBe(text);
                expect(mockApi.writes()).toEqual([]);
            });
        });
    }
}
