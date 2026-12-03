import { expect, test, visit } from './fixtures.mjs';

const endpoint = '/api/multi-agent/markdown-agents';
const permittedReads = new Set(['/api/auth/validate', '/api/notifications/summary', endpoint]);
const records = [
    { name: '馆藏目录', id: 'shelf-index', filename: 'indexes.md', description: '分类索引' },
    { name: '读书会书目', id: 'weekly-booklist', filename: 'weekly.md', description: '春季借阅推荐' },
    { name: '地方志书目', id: 'local-collection', filename: 'gazetteers.md', description: '地方志馆藏' },
];

test.use({ appPermissions: ['auth:self', 'agents:read'] });

for (const [width, theme] of [[1440, 'light'], [320, 'dark']]) {
    test(`catalog search stays inside its toolbar and filters locally at ${width}px`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/api/**', route => {
            const request = route.request();
            const path = new URL(request.url()).pathname;
            if (request.method() === 'GET' && permittedReads.has(path)) return route.fallback();
            mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', endpoint, { json: { agents: records } });
        const main = await visit(page, 'agents-management');
        const toolbar = main.locator('.cs-table-toolbar');
        const search = toolbar.getByRole('textbox', { name: '搜索名称或文件名', exact: true });
        const count = value => main.getByText(`智能体（${value}）`, { exact: true });
        await expect(count(3)).toBeVisible();
        const reads = () => mockApi.calls('GET', endpoint);
        const initialReads = reads().length;
        expect(initialReads).toBeGreaterThan(0);
        await expect(main.getByRole('button', { name: '新建智能体', exact: true })).toHaveCount(0);

        const bounds = await search.boundingBox();
        const toolbarBounds = await toolbar.boundingBox();
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(toolbarBounds.x + toolbarBounds.width + 1);
        await expect(toolbar.getByRole('textbox')).toHaveCount(1);
        await search.focus();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Tab');
        await expect(search).toBeFocused();
        // The shared control gives keyboard focus a visible two-pixel outline.
        await expect.soft(search).toHaveCSS('outline-style', 'solid', { timeout: 750 });
        await expect.soft(search).toHaveCSS('outline-width', '2px', { timeout: 750 });
        for (const [query, result] of [
            ['馆藏目录', '馆藏目录'],
            ['WEEKLY-BOOKLIST', '读书会书目'],
            ['GAZETTEERS.MD', '地方志书目'],
            ['借阅推荐', '读书会书目'],
        ]) {
            await search.fill(query);
            await expect(count(1)).toBeVisible();
            await expect(main.getByRole('gridcell').getByText(result, { exact: true })).toBeVisible();
        }
        await search.fill('  WEEKLY-BOOKLIST');
        await expect(count(0)).toBeVisible();
        await expect(main.getByText('暂无数据', { exact: true })).toBeVisible();
        await search.press('ControlOrMeta+a');
        await search.press('Backspace');
        await expect(search).toBeFocused();
        await expect(search).toHaveValue('');
        await expect(count(3)).toBeVisible();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(reads()).toHaveLength(initialReads);
        expect(mockApi.writes()).toEqual([]);
    });
}
