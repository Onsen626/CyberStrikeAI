import { expect, label, READ_PERMISSIONS, test, visit } from './fixtures.mjs';

const books = Array.from({ length: 21 }, (_, i) => ({
    id: 'book-' + i, host: ['地图册', '植物图鉴'][i] || '阅读手册第' + (i + 1) + '册', project_id: 'library', project_name: '图书室'
}));
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const del = label('common.delete', '删除');
const batch = label('assets.batchDelete', '批量删除…');
const confirmation = page => page.getByRole('dialog', { name: label('assets.deleteConfirm', '确定删除该资产吗？'), exact: true });
const open = async (page, mockApi, rows = books) => {
    mockApi.respond('GET', '/api/assets', { json: { assets: rows.slice(0, 20), total: rows.length } });
    mockApi.respond('GET', '/api/assets/selection', { json: { assets: rows } });
    mockApi.respond('GET', '/api/assets/book-0/facts', { json: { facts: [] } });
    return visit(page, 'asset-library');
};
const row = (main, book) => main.getByRole('row').filter({ hasText: book.host });

test.use({ appPermissions: [...READ_PERMISSIONS, 'asset:delete'] });

for (const from of ['row', 'detail']) {
    test(from + ': cancel restores focus; failed single deletion retries the same record', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        const first = row(main, books[0]);
        await row(main, books[1]).getByRole('checkbox').check();
        let scope = first;
        if (from === 'detail') {
            await button(first, label('common.view', '查看')).click();
            scope = page.getByRole('dialog', { name: label('assets.detailTitle', '资产详情') });
        }
        const trigger = button(scope, del);
        await trigger.press('Enter');
        const dialog = confirmation(page);
        await expect(dialog).toHaveAccessibleDescription(books[0].host);
        await button(dialog, label('common.cancel', '取消')).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
        const path = '/api/assets/book-0';
        mockApi.fail('DELETE', path, '图书记录删除失败');
        await trigger.press('Enter');
        await button(dialog, del).click();
        await expect(page.getByRole('alert').filter({ hasText: '图书记录删除失败' })).toBeVisible();
        await expect(dialog).toBeHidden({ timeout: 1500 });
        await trigger.press('Enter');
        mockApi.respond('DELETE', path, { json: {} });
        await button(dialog, del).click();
        await expect(dialog).toBeHidden();
        expect(mockApi.writes().map(r => [r.method, r.path, r.body])).toEqual([['DELETE', path, null], ['DELETE', path, null]]);
    });
}

for (const all of [false, true]) {
    test((all ? 'matching results' : 'checked rows') + ': batch confirmation keeps selected IDs across cancellation and retry', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        const trigger = button(main, batch);
        await expect(trigger).toBeDisabled();
        if (all) {
            await expect(row(main, books[20])).toHaveCount(0);
            await main.getByRole('button', { name: '选择全部 21 项' }).click();
        } else {
            for (const book of books.slice(0, 2)) await row(main, book).getByRole('checkbox').check();
        }
        const ids = (all ? books : books.slice(0, 2)).map(book => book.id);
        await expect(trigger).toBeEnabled();
        await trigger.press('Enter');
        const dialog = confirmation(page);
        await expect(dialog).toHaveAccessibleDescription(new RegExp('图书室.*' + ids.length));
        await page.keyboard.press('Escape');
        await expect(trigger).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
        await trigger.press('Enter');
        const path = '/api/assets/batch-delete';
        mockApi.fail('POST', path, '书单更新失败');
        await button(dialog, del).click();
        await expect(page.getByRole('alert').filter({ hasText: '书单更新失败' })).toBeVisible();
        await expect(dialog).toBeHidden({ timeout: 1500 });
        await trigger.press('Enter');
        let release;
        const wait = new Promise(resolve => { release = resolve; });
        mockApi.respond('POST', path, async () => { await wait; return { json: { deleted: ids.length } }; });
        try {
            await button(dialog, del).click();
            await expect(button(dialog, del)).toBeDisabled();
            await page.keyboard.press('Escape');
            await expect(dialog).toBeVisible();
        } finally { release(); }
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeDisabled();
        expect(mockApi.writes().map(r => [r.method, r.path, r.body])).toEqual(
            Array.from({ length: 2 }, () => ['POST', path, { asset_ids: ids }])
        );
    });
}

test('mixed project selection keeps batch deletion disabled', async ({ page, mockApi }) => {
    const main = await open(page, mockApi, [books[0], { ...books[1], project_id: 'reading-room' }]);
    for (const book of books.slice(0, 2)) await row(main, book).getByRole('checkbox').check();
    await expect(button(main, batch)).toBeDisabled();
    expect(mockApi.writes()).toEqual([]);
});

test.describe('read-only library', () => {
    test.use({ appPermissions: READ_PERMISSIONS });
    test('list and detail omit every delete action', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        await expect(button(main, del)).toHaveCount(0);
        await expect(button(main, batch)).toHaveCount(0);
        await button(row(main, books[0]), label('common.view', '查看')).click();
        const detail = page.getByRole('dialog', { name: label('assets.detailTitle', '资产详情') });
        await expect(detail).toBeVisible();
        await expect(button(detail, del)).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
    });
});
