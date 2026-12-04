import { expect, test, visit } from './fixtures.mjs';

test.use({ appPermissions: ['files:read'] });

for (const theme of ['light', 'dark']) {
    test(theme + ': attachment sources, fallback labels and list totals', async ({ page, mockApi }) => {
        await page.emulateMedia({ colorScheme: theme });
        const files = ['upload', 'conversation_artifact', 'library', ''].map((source, i) => ({
            name: '读书笔记-' + i, relativePath: '书架/笔记-' + i, source, size: 20
        }));
        mockApi.respond('GET', '/api/chat-uploads', { json: { files, total: 23 } });
        const main = await visit(page, 'chat-files');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const rows = main.getByRole('table').getByRole('row');
        await expect(rows).toHaveCount(5);
        const labels = ['对话附件', '会话产物', 'library', '对话附件'];
        for (const [index, name] of labels.entries()) {
            await expect(rows.nth(index + 1).getByRole('cell').nth(1)).toHaveText(name);
        }
        const count = main.locator('.cs-card-extra').filter({ hasText: /1-4.*23/ });
        await expect(count).toBeVisible();
        const sourceLabel = rows.nth(1).getByRole('cell').nth(1).getByText(labels[0], { exact: true });
        const badge = await sourceLabel.evaluate(el => {
            const b = el.closest('.semi-tag, .chat-files-source-badge') || el;
            return [b.offsetWidth, b.offsetHeight, getComputedStyle(b).fontSize];
        });
        expect(badge).toEqual([64, 20, '12px']);
        await expect(count.locator('.chat-files-list-count')).toHaveCSS('font-size', '12px');
        expect(mockApi.writes()).toEqual([]);
        await expect(rows.nth(1).getByRole('cell').nth(1).locator('.cs-fluid-scope')).toHaveCount(1, { timeout: 500 });
    });
}
