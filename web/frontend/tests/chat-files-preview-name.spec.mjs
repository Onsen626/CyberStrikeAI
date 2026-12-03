import { test, expect, visit, label } from './fixtures.mjs';

test.use({ appPermissions: ['files:read'] });
const name = '江南藏书目录与读书会春季书目'.repeat(3) + '.txt';
const item = { name, relativePath: '书库/' + name, size: 410 };
const collection = '/api/chat-uploads';
const content = '图书馆固定样例：春季推荐书目。';

for (const mode of ['list', 'browse']) {
    test(mode + ': attachment name keeps its footprint, tab order and preview focus', async ({ page, mockApi }) => {
        mockApi.respond('GET', collection, { json: { files: [item], total: 1, folders: ['书库'] } });
        mockApi.respond('GET', collection + '/content', { json: { content } });
        const main = await visit(page, 'chat-files');
        if (mode === 'browse') {
            await main.getByRole('combobox', { name: '分组方式' }).click();
            await page.getByRole('option').filter({ hasText: '按文件夹' }).click();
            const folder = main.getByRole('button', { name: '书库/', exact: true });
            await expect(folder).not.toHaveClass(/cs-fluid-control/);
            await folder.press('Enter');
            expect(mockApi.calls('GET', collection + '/content')).toHaveLength(0);
        }
        const trigger = main.getByRole('button', { name, exact: true });
        const row = main.getByRole('row').filter({ has: page.getByRole('button', { name, exact: true }) });
        const preview = row.getByRole('button', { name: '预览', exact: true });
        await expect(trigger).toHaveAttribute('title', item.relativePath);
        for (const maxWidth of ['', '96px']) {
            // Compare with the original native button in the same cell, with the actual browser font.
            const sizes = await trigger.evaluate((el, limit) => {
                function measure(button) {
                    const range = document.createRange();
                    range.selectNodeContents(document.createTreeWalker(button, NodeFilter.SHOW_TEXT).nextNode());
                    const css = getComputedStyle(button);
                    return [button.offsetWidth, button.offsetHeight, range.getClientRects().length,
                        css.whiteSpace, css.textOverflow, css.color];
                }
                el.style.maxWidth = limit;
                const actual = measure(el);
                const reference = document.createElement('button');
                reference.type = 'button';
                reference.className = 'chat-files-name';
                reference.textContent = el.textContent;
                reference.style.maxWidth = limit;
                el.replaceWith(reference);
                try { return { actual, original: measure(reference) }; }
                finally { reference.replaceWith(el); }
            }, maxWidth);
            expect(sizes.actual).toEqual(sizes.original);
            if (maxWidth) expect(sizes.actual[2]).toBeGreaterThan(1);
        }
        await trigger.focus();
        await page.keyboard.press('Tab');
        await expect(preview).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(trigger).toBeFocused();
        if (mode === 'list') await trigger.press('Enter'); else await trigger.click();
        const dialog = page.getByRole('dialog', { name, exact: true });
        await expect(dialog.locator('pre')).toHaveText(content);
        await dialog.getByRole('button', { name: label('common.close'), exact: true }).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(mockApi.calls('GET', collection + '/content').map(r => new URLSearchParams(r.query).get('path'))).toEqual([item.relativePath]);
        expect(mockApi.requests.every(r => r.method === 'GET' &&
            ['/api/auth/validate', '/api/notifications/summary', collection, collection + '/content'].includes(r.path))).toBe(true);
        await expect(trigger).toHaveClass(/cs-fluid-control/, { timeout: 500 });
    });
}
