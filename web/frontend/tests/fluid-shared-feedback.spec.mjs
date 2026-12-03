import { test, expect, visit, ORIGIN, STAMP } from './fixtures.mjs';

const item = { id: 'fixture-reading-room', title: '阅览室开放时间', category: '读者指南', content: '周六上午九点开放。', updatedAt: STAMP };
const hits = [{ id: item.id, title: item.title, excerpt: item.content }];
const record = { id: 'fixture-weekend', query: '周六几点开放？', retrievedItems: hits, createdAt: STAMP };
const itemsPath = '/api/knowledge/items';

for (const [pageId, path, result, text] of [
    ['knowledge-retrieval-logs', '/api/knowledge/retrieval-logs', { logs: [record], total: 1 }, record.query],
    ['knowledge-management', itemsPath, { items: [item], total: 1 }, item.title],
]) {
    test(pageId + ': retry in the shared error banner restores the list', async ({ page, mockApi }) => {
        const message = '图书馆资料暂时无法读取';
        mockApi.fail('GET', path, message);
        const main = await visit(page, pageId);
        const alert = main.getByRole('alert').filter({ hasText: message });
        await expect(alert).toBeVisible();
        const before = mockApi.calls('GET', path).length;
        mockApi.respond('GET', path, { json: result });
        await alert.getByRole('button', { name: '刷新', exact: true }).click();
        await expect(main.getByRole('table').getByText(text, { exact: true })).toBeVisible();
        await expect(alert).toHaveCount(0);
        expect(mockApi.calls('GET', path)).toHaveLength(before + 1);
        expect(mockApi.writes()).toEqual([]);
    });
}

test('retrieval details collapse, expand and copy the exact read-only JSON', async ({ page, context, mockApi }) => {
    // Capture the page's clipboard write without touching the machine clipboard.
    await context.addInitScript(origin => {
        if (location.origin === origin) Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: async text => { window.fixtureCopiedText = text; } },
        });
    }, ORIGIN);
    mockApi.respond('GET', '/api/knowledge/retrieval-logs', { json: { logs: [record], total: 1 } });
    const main = await visit(page, 'knowledge-retrieval-logs');
    await main.getByRole('button', { name: record.query }).click();
    const dialog = page.getByRole('dialog', { name: '检索日志详情' });
    const body = dialog.locator('pre');
    const json = JSON.stringify(hits, null, 2);
    await expect(body).toBeVisible();
    expect(await body.textContent()).toBe(json);
    expect(await body.evaluate(node => node.isContentEditable)).toBe(false);
    await expect(dialog.getByRole('textbox')).toHaveCount(0);
    const collapse = dialog.getByRole('button', { name: '收起', exact: true });
    await expect(collapse).toHaveAttribute('aria-expanded', 'true');
    await collapse.click();
    await expect(body).toBeHidden();
    const expand = dialog.getByRole('button', { name: '展开', exact: true });
    await expect(expand).toHaveAttribute('aria-expanded', 'false');
    await expand.click();
    await expect(body).toBeVisible();
    await expect(collapse).toHaveAttribute('aria-expanded', 'true');
    await dialog.getByRole('button', { name: '复制', exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.fixtureCopiedText)).toBe(json);
    expect(mockApi.writes()).toEqual([]);
});

test.describe('knowledge item confirmation', () => {
    test.use({ appPermissions: ['auth:self', 'knowledge:read', 'knowledge:write'] });
    test('cancel restores focus; a failed delete stays open and can be retried', async ({ page, mockApi }) => {
        let items = [item];
        const path = itemsPath + '/' + item.id;
        mockApi.respond('GET', itemsPath, () => ({ json: { items, total: items.length } }));
        const main = await visit(page, 'knowledge-management');
        const row = main.getByRole('row').filter({ hasText: item.title });
        const remove = row.getByRole('button', { name: '删除', exact: true });
        const dialog = page.getByRole('dialog', { name: '删除知识项「' + item.title + '」？', exact: true });
        await remove.click();
        await dialog.getByRole('button', { name: '取消', exact: true }).click();
        await expect(dialog).toBeHidden();
        await expect(remove).toBeFocused();
        expect(mockApi.writes()).toEqual([]);

        const error = '资料暂时未能删除，请重试';
        mockApi.fail('DELETE', path, error);
        await remove.press('Enter');
        const confirm = dialog.getByRole('button', { name: '确定', exact: true });
        await confirm.click();
        await expect(dialog.getByRole('alert')).toHaveText(error);
        await expect(confirm).toBeEnabled();
        expect(mockApi.calls('DELETE', path)).toHaveLength(1);

        mockApi.respond('DELETE', path, () => {
            items = [];
            return { json: { success: true } };
        });
        await confirm.click();
        await expect(dialog).toBeHidden();
        await expect(main.getByRole('table').getByText('暂无数据', { exact: true })).toBeVisible();
        await expect(row).toHaveCount(0);
        expect(mockApi.writes().map(({ method, path: url, status }) => [method, url, status]))
            .toEqual([['DELETE', path, 503], ['DELETE', path, 200]]);
    });
});
