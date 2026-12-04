import { desktopCi } from './ci-scope.mjs';
import { expect, test, visit } from './fixtures.mjs';

const path = '/api/knowledge/retrieval-logs';
const book = { id: 'books/one', query: '寻找图书馆收藏的诗集', conversationId: 'reading', retrievedItems: [] };
async function open(page, mockApi) {
    mockApi.respond('GET', path, (_, url) => ({
        json: { logs: book.conversationId.startsWith(url.searchParams.get('conversationId') || '') ? [book] : [] }
    }));
    return visit(page, 'knowledge-retrieval-logs');
}

test.describe('read-only history', () => {
    test.use({ appPermissions: ['knowledge:read'] });
    test('filters on change, clears by keyboard and keeps the original numeric limits', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        const id = main.getByPlaceholder('按会话 ID 过滤', { exact: true });
        const limit = main.getByPlaceholder('条数', { exact: true });
        const latest = () => mockApi.calls('GET', path).at(-1)?.query;
        await expect.poll(latest).toBe('?limit=50');
        await id.focus();
        for (const [key, filter] of [['r', 'r'], ['e', 're']]) {
            await id.press(key);
            await expect.poll(latest).toBe(`?conversationId=${filter}&limit=50`);
        }
        await id.fill('other');
        await expect(main.getByRole('row').filter({ hasText: book.query })).toHaveCount(0);
        await id.press("ControlOrMeta+a");
        await id.press('Backspace');
        await expect.poll(latest).toBe('?limit=50');
        await expect(id).toBeFocused();
        await id.press('Tab');
        await expect(limit).toBeFocused();
        for (const [input, expected] of [['999', '500'], ['-7', '1'], ['15', '15'], ['', '50']]) {
            await limit.fill(input);
            await expect(limit).toHaveValue(expected);
            await expect.poll(latest).toBe('?limit=' + expected);
        }
        const row = main.getByRole('row').filter({ hasText: book.query });
        await expect(row.getByRole('button', { name: '详情', exact: true })).toBeVisible();
        await expect(row.getByRole('button', { name: '删除', exact: true })).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
        await expect.soft(id).toHaveClass(/cs-fluid-text-field/, { timeout: 500 });
        await expect(limit).toHaveClass(/cs-fluid-text-field/, { timeout: 500 });
        await expect(id).toHaveCSS('width', '260px');
        await expect(limit).toHaveCSS('width', '100px');
        await expect(id).toHaveCSS('height', '32px');
        await expect(main.getByText('条', { exact: true })).toBeVisible();
    });
});

test.describe('history deletion', () => {
    test.use({ appPermissions: ['knowledge:read', 'knowledge:delete'] });
    test('retains each locale’s delete name, keyboard cancellation and the encoded row request', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        const row = main.getByRole('row').filter({ hasText: book.query });
        for (const [current, choice, name] of [
            [null, null, '删除'], ['zh-CN', 'English', 'Delete'], ['en-US', 'Русский', 'Удалить'], ['ru-RU', 'العربية', 'حذف']
        ]) {
            if (desktopCi && choice && choice !== 'English') continue;
            if (choice) {
                await page.getByRole('banner').getByRole('button', { name: current, exact: true }).click();
                await page.getByRole('menuitemradio', { name: choice, exact: true }).click();
            }
            const remove = row.getByRole('button', { name, exact: true });
            await expect(remove).toBeVisible();
            // The filter placeholders are the existing, untranslated page text.
            await expect(main.getByRole('textbox', { name: '按会话 ID 过滤', exact: true })).toBeVisible();
            await expect(main.getByRole('textbox', { name: '条数', exact: true })).toBeVisible();
        }
        const remove = row.getByRole('button', { name: desktopCi ? 'Delete' : 'حذف', exact: true });
        const dialog = page.getByRole('dialog', { name: '删除该检索日志？' });
        await row.getByRole('button', { name: '详情', exact: true }).focus();
        await page.keyboard.press('Tab');
        await expect(remove).toBeFocused();
        await remove.press('Enter');
        await expect(dialog).toHaveAccessibleDescription(book.query);
        await page.keyboard.press('Escape');
        await expect(remove).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
        await expect.soft(remove).toHaveClass(/cs-fluid-control/, { timeout: 500 });
        const encoded = path + '/books%2Fone';
        mockApi.respond('DELETE', encoded, () => {
            mockApi.respond('GET', path, { json: { logs: [] } });
            return { status: 204 };
        });
        await remove.click();
        await dialog.getByRole('button').last().click();
        await expect(row).toHaveCount(0);
        expect(mockApi.writes().map(({ method, path, body }) => [method, path, body])).toEqual([['DELETE', encoded, null]]);
    });
});
