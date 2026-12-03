import { test, expect, visit } from './fixtures.mjs';

test.use({ appPermissions: ['files:read', 'files:write'] });
const longTitle = '春季读书会：' + '江南书目与地方志的阅读笔记。'.repeat(8);
const attachments = [
    ['古籍目录', 'unused-id'], [longTitle, 'unused-long-id'], ['', 'library-17'], ['', '']
].map(([conversationTitle, conversationId], i) => ({
    conversationTitle, conversationId, name: '书目' + i + '.txt', relativePath: 'reading/book' + i + '.txt'
}));

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test('conversation labels and folder location at ' + width + 'px, ' + theme, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        mockApi.respond('GET', '/api/chat-uploads', { json: { files: attachments, total: attachments.length } });
        const main = await visit(page, 'chat-files');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const muted = await main.evaluate(el => {
            const sample = document.createElement('span');
            sample.style.color = 'var(--semi-color-text-2)';
            el.append(sample);
            const color = getComputedStyle(sample).color;
            sample.remove();
            return color;
        });
        const table = main.getByRole('table');
        const long = table.getByText(longTitle, { exact: true });
        const popup = page.locator('.chat-files-title-tip');
        for (const [i, text] of ['古籍目录', longTitle, 'library-17', '—'].entries()) {
            const cell = table.getByRole('row').filter({ hasText: attachments[i].name }).getByRole('cell').nth(2);
            await expect(cell).toHaveText(text);
            const label = cell.getByText(text, { exact: true });
            await expect(label).toHaveCSS('color', muted);
            await expect(label).toHaveCSS('font-size', '12px');
            await expect(label).toHaveCSS('line-height', '16px');
        }
        const create = main.getByRole('button', { name: /新建文件夹$/ });
        await create.click();
        const dialog = page.getByRole('dialog');
        const location = dialog.getByText('位置：/', { exact: true });
        await expect(location).toHaveCSS('color', muted);
        await expect(location).toHaveCSS('font-size', '12px');
        await expect(location).toHaveCSS('line-height', '16px');
        await dialog.getByRole('button', { name: '取消', exact: true }).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(create).toBeFocused();
        const short = table.getByText('古籍目录', { exact: true });
        expect(await short.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        await short.hover();
        await page.waitForTimeout(500);
        await expect(popup).toBeHidden();
        // Compare the same title at two actual widths without changing the page layout.
        await table.evaluate(el => { el.style.tableLayout = 'fixed'; el.style.width = '1100px'; });
        await long.hover();
        expect(await long.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true);
        await expect(popup).toHaveText(longTitle);
        await expect(popup).toBeVisible();
        const box = await popup.boundingBox();
        expect(box.width).toBeLessThanOrEqual(width);
        await short.hover();
        await expect(popup).toBeHidden();
        await long.hover();
        await expect(popup).toBeVisible();
        await table.evaluate(el => { el.style.tableLayout = ''; el.style.width = ''; });
        await long.hover();
        await expect.poll(() => long.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        // The Fluid tooltip uses a 200ms hover delay.
        await page.waitForTimeout(500);
        await expect(popup).toBeHidden();
        await expect(short).not.toHaveAttribute('aria-describedby', /\S/);
        expect(mockApi.requests.every(r => r.method === 'GET' &&
            ['/api/auth/validate', '/api/notifications/summary', '/api/chat-uploads'].includes(r.path))).toBe(true);
    });
}
