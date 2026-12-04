import { expect, test, visit } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'asset:read'] });
for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(width + ' ' + theme + ': truncated catalog cells expose full text with pointer and keyboard', async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        const host = '春季馆藏联合目录'.repeat(6), source = '地方文献编目中心'.repeat(3);
        mockApi.respond('GET', '/api/assets', { json: { assets: [
            { id: 'one', host, source }, { id: 'two', host: '短书名', source: '编目' }
        ], total: 2 } });
        const main = await visit(page, 'asset-overview');
        const row = main.getByRole('row').filter({ hasText: host.slice(0, 34) });
        for (const [full, max] of [[host, 34], [source, 14]]) {
            const trigger = row.getByText(full.slice(0, max) + '…', { exact: true });
            await trigger.hover();
            const text = page.getByText(full, { exact: true });
            await expect(text).toBeVisible();
            await page.mouse.move(0, 0);
            await expect(text).toBeHidden();
        }
        // Walk back from the existing row action: source and target precede it.
        await row.getByRole('button').last().focus();
        for (const [full, max] of [[source, 14], [host, 34]]) {
            const trigger = row.getByText(full.slice(0, max) + '…', { exact: true });
            await page.keyboard.press('Shift+Tab');
            await expect(trigger).toBeFocused({ timeout: 1500 });
            await expect(trigger).toHaveAccessibleDescription(full);
            const tip = page.getByRole('tooltip').filter({ hasText: full });
            await expect(tip).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(tip).toBeHidden();
            await expect(trigger).toBeFocused();
        }
        const short = main.getByText('短书名', { exact: true });
        await short.hover();
        await expect(short).not.toHaveAttribute('tabindex', '0');
        await expect(page.getByRole('tooltip')).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
    });
}
