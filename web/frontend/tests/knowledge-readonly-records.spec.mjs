import { expect, test, visit } from './fixtures.mjs';

test.use({ appPermissions: ['knowledge:read'] });
for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(width + 'px ' + theme + ': a catalog reader opens the listed record and returns without another fetch', async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        const record = { id: 'folio-2', filePath: '地方志/目录.md' };
        mockApi.respond('GET', '/api/knowledge/items', { json: { items: [record], total: 1 } });
        const main = await visit(page, 'knowledge-management');
        const row = main.getByRole('row').filter({ hasText: record.filePath });
        const view = row.getByRole('button', { name: '查看' });
        await expect(row.getByRole('button')).toHaveCount(1);
        const reads = () => mockApi.requests.filter(r => r.path.startsWith('/api/knowledge/')).length;
        const before = reads();
        await view.press('Enter');
        const dialog = page.getByRole('dialog', { name: '知识项' });
        await expect(dialog.getByRole('term')).toHaveText(['分类', '文件路径', '创建时间', '更新时间']);
        await expect(dialog.getByRole('definition').nth(0)).toHaveText('—');
        await expect(dialog.getByRole('definition').nth(1)).toHaveText(record.filePath);
        await expect(dialog.getByText('（内容需要打开原文查看）')).toBeVisible();
        expect(await dialog.evaluate(el => el.offsetWidth)).toBe(Math.min(width, 640));
        await dialog.getByRole('button', { name: '关闭', exact: true }).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(view).toBeFocused();
        expect(reads()).toBe(before);
        expect(mockApi.writes()).toEqual([]);
    });

    test(width + 'px ' + theme + ': ranked library results expose list order and distinguish missing and zero scores', async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        const endpoint = '/api/knowledge/search';
        mockApi.respond('POST', endpoint, ({ body }) => ({ json: { results: body.query === '地方志' ? [
            { id: 'first', item: { title: '卷一', content: '古籍目录' }, score: 0 },
            { id: 'book-b', content: '借阅规则' }
        ] : [] } }));
        const main = await visit(page, 'knowledge-management');
        await main.getByRole('button', { name: '检索测试' }).press('Enter');
        const dialog = page.getByRole('dialog', { name: '知识检索测试' });
        const query = dialog.getByRole('textbox', { name: '检索语句', exact: true });
        await query.fill('地方志');
        await query.press('Enter');
        await expect(dialog.getByText('卷一', { exact: true })).toBeVisible();
        for (const [name, weight, color] of [
            ['卷一', '600', theme === 'light' ? 'rgb(24, 23, 27)' : 'rgb(255, 255, 255)'],
            ['相似度 0.000', '400', theme === 'light' ? 'rgb(89, 86, 96)' : 'rgb(161, 161, 170)']
        ]) {
            const text = dialog.getByText(name, { exact: true });
            expect(await text.evaluate(el => {
                const s = getComputedStyle(el);
                return [s.fontSize, s.lineHeight, s.fontWeight, s.color];
            })).toEqual(['14px', '20px', weight, color]);
        }
        const list = dialog.getByRole('list', { name: '检索结果' });
        const hits = list.getByRole('listitem');
        await expect(hits).toHaveCount(2, { timeout: 1000 });
        await expect(hits.nth(0)).toContainText(/#1.*卷一.*相似度 0\.000.*古籍目录/);
        await expect(hits.nth(1)).toContainText(/#2.*book-b.*借阅规则/);
        await expect(hits.nth(1)).not.toContainText('相似度');
        await query.fill('其他书目');
        await query.press('Enter');
        await expect(dialog.getByText('没有命中结果')).toBeVisible();
        await expect(list).toHaveCount(0);
        expect(mockApi.writes().map(({ path, body }) => [path, body]))
            .toEqual([[endpoint, { query: '地方志', topK: 5 }], [endpoint, { query: '其他书目', topK: 5 }]]);
    });
}
