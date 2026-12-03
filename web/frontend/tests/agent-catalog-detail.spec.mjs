import { expect, test, visit } from './fixtures.mjs';

const catalog = '/api/multi-agent/markdown-agents';
const record = { filename: 'reading list.md', id: 'reading-catalog', name: '阅览室书目', description: '馆藏索引' };
const detail = `${catalog}/${encodeURIComponent(record.filename)}`;
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', catalog, detail]);
const markdown = '# 春季馆藏\n\n纸质藏书目录。';

test.use({ appPermissions: ['auth:self', 'agents:read'] });

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`read-only catalog detail keeps panel focus and returns to the record at ${width}px`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/api/**', route => {
            const request = route.request();
            const path = new URL(request.url()).pathname;
            if (request.method() === 'GET' && allowed.has(path)) return route.fallback();
            mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', catalog, { json: { agents: [record] } });
        mockApi.respond('GET', detail, { json: { ...record, kind: 'sub', instruction: markdown, raw: '馆藏详情记录' } });
        const main = await visit(page, 'agents-management');
        const trigger = main.getByRole('row').filter({ hasText: record.name }).getByRole('button', { name: '详情', exact: true });
        const open = () => trigger.press('Enter');
        await open();
        const dialog = page.getByRole('dialog', { name: record.name, exact: true });
        await expect(dialog).toHaveAttribute('aria-modal', 'true');
        await expect(dialog).toBeFocused();
        await expect.poll(async () => {
            const box = await dialog.boundingBox();
            return box && [Math.round(box.width), Math.round(box.x + box.width)];
        }).toEqual([Math.min(width, 720), width]);
        await expect(dialog.getByRole('heading', { name: '春季馆藏', exact: true })).toBeVisible();
        await expect(dialog.getByText('纸质藏书目录。', { exact: true })).toBeVisible();
        await expect(dialog.getByText(record.id, { exact: true })).toBeVisible();
        await expect(dialog.getByRole('button', { name: /取消|确定|保存/ })).toHaveCount(0);

        const close = dialog.getByRole('button').first();
        // The shared drawer exposes a localized label for the icon-only close action.
        await expect.soft(close).toHaveAccessibleName('关闭', { timeout: 1000 });
        const expand = dialog.getByRole('button', { name: '展开', exact: true });
        await expect(expand).toHaveAttribute('aria-expanded', 'false');
        await page.keyboard.press('Tab');
        await expect(close).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(expand).toBeFocused();
        await expand.press('Enter');
        await expect(dialog.getByText('"馆藏详情记录"', { exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();

        await open();
        await expect(dialog).toBeFocused();
        if (width === 1440) await page.mouse.click(24, 100);
        else await close.click();
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        await expect(page).toHaveURL(/#\/agents-management$/);
        expect(mockApi.calls('GET', detail)).toHaveLength(2);
        expect(mockApi.writes()).toEqual([]);
    });
}
