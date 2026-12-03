import { test, expect, visit } from './fixtures.mjs';

const list = '/api/chat-uploads', content = list + '/content';
const item = { relativePath: '书库/诗歌/春日.txt', name: '春日.txt', size: 32 };
for (const write of [false, true]) {
    test.describe(write ? 'editable' : 'read only', () => {
        test.use({ appPermissions: write ? ['files:read', 'files:write'] : ['files:read'] });
        test('row actions and local book directory navigation', async ({ page, mockApi }) => {
            await page.setViewportSize({ width: write ? 390 : 1440, height: 900 });
            mockApi.respond('GET', list, { json: { files: [item], total: 1, folders: ['书库', '书库/诗歌'] } });
            mockApi.respond('GET', content, { json: { content: '一册春日诗选。' } });
            const main = await visit(page, 'chat-files');
            const row = main.getByRole('row').filter({ has: page.getByRole('button', { name: item.name, exact: true }) });
            async function preview() {
                const buttons = row.getByRole('cell').last().getByRole('button');
                await expect(buttons).toHaveText(['预览', '复制路径', '下载', '删除']);
                for (let i = 0; i < 4; i++) expect(await buttons.nth(i).isDisabled()).toBe(i === 3 && !write);
                const name = row.getByRole('button', { name: item.name });
                await name.focus();
                await page.keyboard.press('Tab');
                await expect(buttons.first()).toBeFocused();
                const sizes = await buttons.evaluateAll(nodes => nodes.map(el => [el.offsetWidth, el.offsetHeight]));
                expect(sizes).toEqual([[52, 24], [80, 24], [52, 24], [52, 24]]);
                const group = row.locator('.chat-files-row-actions');
                await expect(group).toHaveCSS('gap', '4px');
                await expect(group).toHaveCSS('flex-wrap', 'wrap');
                await group.evaluate(el => el.style.width = '140px');
                const boxes = await buttons.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().top));
                expect(boxes[0]).toBe(boxes[1]);
                expect(boxes[2] - boxes[0]).toBe(28);
                expect(boxes[2]).toBe(boxes[3]);
                await group.evaluate(el => el.style.width = '');
                await buttons.first().press('Enter');
                const dialog = page.getByRole('dialog', { name: item.name });
                await expect(dialog.locator('pre')).toHaveText('一册春日诗选。');
                await dialog.getByRole('button', { name: '关闭', exact: true }).press('Enter');
                await expect(dialog).toBeHidden();
                await expect(buttons.first()).toBeFocused();
            }
            await preview();
            await main.getByRole('combobox', { name: '分组方式' }).click();
            await page.getByRole('option').filter({ hasText: '按文件夹' }).click();
            const crumb = page.getByRole('navigation', { name: 'breadcrumb' }).getByRole('button');
            await main.getByRole('button', { name: '书库/', exact: true }).press('Enter');
            await expect(crumb).toHaveText(['文件', '书库']);
            const enter = main.getByRole('button', { name: '进入', exact: true });
            await enter.click();
            await expect(crumb).toHaveText(['文件', '书库', '诗歌']);
            await preview();
            await crumb.nth(1).press('Enter');
            await expect(enter).toBeVisible();
            await expect(crumb.nth(1)).toBeFocused();
            await crumb.first().press('Enter');
            await expect(crumb).toHaveCount(1);
            await expect(crumb.first()).toBeFocused();
            expect(mockApi.calls('GET', content).map(r => new URLSearchParams(r.query).get('path'))).toEqual([item.relativePath, item.relativePath]);
            expect(mockApi.requests.every(r => r.method === 'GET' && ['/api/auth/validate', '/api/notifications/summary', list, content].includes(r.path))).toBe(true);
            await expect(enter).toHaveClass(/cs-fluid-control/, { timeout: 500 });
        });
    });
}
