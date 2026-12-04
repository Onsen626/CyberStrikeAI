import { expect, test, visit } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'knowledge:read', 'knowledge:write'] });

test('default Fluid confirmation locks cancellation while pending, then displays the error and retries', async ({ page, mockApi }) => {
    const book = { id: 'book-index-note', title: '图书馆读书笔记目录', category: '藏书' };
    const collection = '/api/knowledge/items';
    const endpoint = collection + '/' + book.id;
    const failure = '图书馆模拟回调暂未完成';
    mockApi.respond('GET', collection, { json: { items: [book], total: 1 } });
    await page.route('**/*', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (request.method() === 'GET' || (request.method() === 'DELETE' && path === endpoint)) return route.fallback();
        mockApi.unexpected.push('Blocked ' + request.method() + ' ' + path);
        return route.abort();
    });
    const main = await visit(page, 'knowledge-management');
    const trigger = main.getByRole('row', { name: new RegExp(book.title) }).getByRole('button', { name: '删除', exact: true });
    const dialog = page.getByRole('dialog', { name: `删除知识项「${book.title}」？`, exact: true });
    const ok = dialog.getByRole('button', { name: '确定', exact: true });
    const cancel = dialog.getByRole('button', { name: '取消', exact: true });
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    mockApi.respond('DELETE', endpoint, async () => {
        await pending;
        return { status: 503, json: { error: failure } };
    });
    try {
        await trigger.press('Enter');
        await expect(dialog).not.toHaveCSS('box-shadow', 'none');
        await expect(dialog).toHaveCSS('border-top-width', '1px');
        await ok.press('Enter');
        await expect.poll(() => mockApi.calls('DELETE', endpoint).length).toBe(1);
        await expect(cancel).toBeDisabled();
        await expect(ok).toBeDisabled();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeVisible();
    } finally {
        release();
    }
    await expect(dialog.getByRole('alert')).toHaveText(failure);
    await expect(ok).toBeEnabled();
    await expect(cancel).toBeEnabled();
    mockApi.respond('DELETE', endpoint, { json: {} });
    await ok.press('Enter');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(mockApi.writes().map(r => [r.method, r.path, r.body, r.status])).toEqual([
        ['DELETE', endpoint, null, 503], ['DELETE', endpoint, null, 200]
    ]);
});
