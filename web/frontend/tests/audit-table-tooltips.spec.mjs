import { visitSectionFixture } from './retired-section.mjs';
import { test, expect } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'audit:read'] });
const longMessage = '河岸图书馆登记归还：' + '春季藏书编目与版本核对记录。'.repeat(6);
const resourceId = 'library-shelf-inventory-2026-spring-volume-17';
const records = [
    { id: 'catalog', message: longMessage, resourceType: '图书目录', resourceId, level: 'warning' },
    { id: 'short', message: '已归还馆藏册', level: 'info', resourceId: 'book-17' },
    { id: 'blank' }
];
const visibleText = longMessage.slice(0, 68) + '…';

async function openAudit(page, mockApi) {
    await page.route('**/*', route => {
        const request = route.request();
        const allowed = ['/api/auth/validate', '/api/notifications/summary', '/api/audit/logs', '/api/audit/meta', '/api/audit/summary'];
        const path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && (!path.startsWith('/api/') || allowed.includes(path))) return route.fallback();
        mockApi.unexpected.push('Blocked ' + request.method() + ' ' + path);
        return route.abort();
    });
    mockApi.respond('GET', '/api/audit/logs', { json: { logs: records, total: records.length } });
    mockApi.respond('GET', '/api/audit/meta', { json: { enabled: true } });
    mockApi.respond('GET', '/api/audit/summary', { json: { total: records.length } });
    return (await visitSectionFixture(page, 'audit')).getByRole('table', { name: '日志审计' });
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(width + ' ' + theme + ': mouse targets display full read-only values, then close', async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 950 });
        await page.emulateMedia({ colorScheme: theme });
        const table = await openAudit(page, mockApi);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const cells = table.locator('tbody tr').first().getByRole('cell');
        const resource = cells.last().getByText(resourceId.slice(0, 22) + '…', { exact: true });
        const tooltip = page.getByRole('tooltip');
        await expect(tooltip).toBeHidden();
        await resource.hover();
        await expect(tooltip).toHaveText('图书目录 · ' + resourceId);
        const bubble = page.locator('.audit-tooltip-bubble, .semi-tooltip-wrapper[role=tooltip]');
        await expect(bubble).toHaveCSS('opacity', '1');
        const targetBox = await resource.boundingBox();
        const box = await bubble.boundingBox();
        const style = await bubble.evaluate(node => {
            const s = getComputedStyle(node);
            return [s.backgroundColor, s.color, s.fontSize, s.lineHeight, s.padding, s.borderRadius];
        });
        const colors = theme === 'light'
            ? ['rgb(65, 70, 76)', 'rgb(250, 249, 252)']
            : ['rgb(198, 202, 205)', 'rgb(6, 1, 10)'];
        expect(style).toEqual([...colors, '14px', '20px', '8px 12px', '8px']);
        const layout = await bubble.evaluate(node => {
            const text = node.querySelector('[role="tooltip"]') || node;
            const range = document.createRange();
            range.selectNodeContents(text);
            const fragments = [...range.getClientRects()].filter(fragment => fragment.width && fragment.height);
            const style = getComputedStyle(node);
            const lineHeight = parseFloat(style.lineHeight);
            const firstTop = Math.min(...fragments.map(fragment => fragment.top));
            const lines = new Set(fragments.map(fragment => Math.round((fragment.top - firstTop) / lineHeight))).size;
            const verticalPadding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
            return { lines, expectedHeight: verticalPadding + lines * lineHeight,
                clipped: node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth };
        });
        expect(Math.round(box.width)).toBe(240);
        expect(layout.lines).toBeGreaterThan(1);
        expect(Math.round(box.height)).toBe(Math.round(layout.expectedHeight));
        expect(layout.clipped).toBe(false);
        expect(Math.round(targetBox.y - box.y - box.height)).toBe(8);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        await page.mouse.move(1, 1);
        await expect(tooltip).toBeHidden();
        const rest = table.locator('tbody tr');
        for (const [row, column, value] of [[1, -1, 'book-17'], [2, -1, '—']]) {
            const target = rest.nth(row).getByRole('cell').nth(column).getByText(value, { exact: true });
            await target.hover();
            await expect(tooltip).toHaveText(value);
            await page.mouse.move(1, 1);
            await expect(tooltip).toBeHidden();
        }
        expect(mockApi.writes()).toEqual([]);
    });

    test(width + ' ' + theme + ': message text, badge and adjacent gap share the tooltip hit area', async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 950 });
        await page.emulateMedia({ colorScheme: theme });
        const table = await openAudit(page, mockApi);
        const rows = table.locator('tbody tr');
        const cell = (row) => rows.nth(row).getByRole('cell').nth(1);
        const message = cell(0).getByText(visibleText, { exact: true });
        const warning = cell(0).getByText('warning', { exact: true });
        const tooltip = page.getByRole('tooltip');
        await expect(tooltip).toBeHidden();
        await message.hover();
        await expect(tooltip).toHaveText(longMessage, { timeout: 1500 });
        const bubble = page.locator('.audit-tooltip-bubble, .semi-tooltip-wrapper[role=tooltip]');
        await expect(bubble).toHaveCSS('opacity', '1');
        const [bubbleBox, messageBox] = await Promise.all([bubble.boundingBox(), message.boundingBox()]);
        expect(bubbleBox.y + bubbleBox.height).toBeLessThanOrEqual(messageBox.y);
        expect(bubbleBox.x).toBeGreaterThanOrEqual(0);
        expect(bubbleBox.x + bubbleBox.width).toBeLessThanOrEqual(width);
        await page.mouse.move(1, 1);
        await expect(tooltip).toBeHidden();

        await warning.hover();
        await expect(tooltip).toHaveText(longMessage);
        const [badge, text] = await Promise.all([warning.locator('..').boundingBox(), message.boundingBox()]);
        expect(Math.round(text.x - badge.x - badge.width)).toBe(6);
        await page.mouse.move(text.x - 3, badge.y + badge.height / 2);
        await expect(tooltip).toHaveText(longMessage);
        await page.mouse.move(1, 1);
        await expect(tooltip).toBeHidden();

        for (const [row, value] of [[1, '已归还馆藏册'], [2, '—']]) {
            await cell(row).getByText(value, { exact: true }).hover();
            await expect(tooltip).toHaveText(value);
            await page.mouse.move(1, 1);
            await expect(tooltip).toBeHidden();
        }
        expect(mockApi.writes()).toEqual([]);
    });
}
