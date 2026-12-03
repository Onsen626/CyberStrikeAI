import { expect, test, visit } from './fixtures.mjs';

const collection = '/api/skills';
const note = { id: 'library-notes', name: '河岸图书笔记', description: '虚构书目整理说明', file_count: 1 };
const record = collection + '/' + note.id;
const heading = '删除技能「河岸图书笔记」？';
const deleteButton = main => main.getByRole('row', { name: /河岸图书笔记/ })
    .getByRole('button', { name: '删除', exact: true });

test.afterEach(async ({ mockApi }) => {
    expect(mockApi.requests.filter(r => r.path.startsWith(collection + '/')).every(r =>
        (r.method === 'GET' && r.path === record + '/files') ||
        (r.method === 'DELETE' && r.path === record && r.query === '' && r.body === null && r.fulfilled)
    )).toBe(true);
    expect(mockApi.writes().every(r => r.method === 'DELETE' && r.path === record)).toBe(true);
});

async function open(page, mockApi) {
    mockApi.respond('GET', collection, { json: { skills: [note], total: 1 } });
    mockApi.respond('GET', record + '/files', { json: { files: ['reading-notes.md'] } });
    const main = await visit(page, 'skills-management');
    await expect(main.getByRole('cell', { name: /河岸图书笔记/ })).toBeVisible();
    return main;
}

test.describe('read-only library account', () => {
    test.use({ appPermissions: ['auth:self', 'skills:read'] });

    test('opens and closes details without opening a file', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        const details = main.getByRole('button', { name: '详情', exact: true });
        await expect(deleteButton(main)).toHaveCount(0);
        await details.press('Enter');
        const drawer = page.getByRole('dialog', { name: note.name, exact: true });
        await expect(drawer.getByRole('button', { name: 'reading-notes.md', exact: true })).toBeVisible();
        await expect(drawer.getByRole('button', { name: '保存', exact: true })).toHaveCount(0);
        await drawer.getByRole('button', { name: '关闭', exact: true }).press('Enter');
        await expect(drawer).toBeHidden();
        await expect(details).toBeFocused();
        expect(mockApi.calls('GET', record + '/files')).toHaveLength(1);
        expect(mockApi.writes()).toEqual([]);
    });
});

for (const [width, colorScheme] of [[1280, 'light'], [390, 'dark']]) {
    test.describe(`catalog labels at ${width}px`, () => {
        test.use({ viewport: { width, height: 844 }, colorScheme,
            appPermissions: ['auth:self', 'skills:read', 'skills:write'] });

        test('retains display order and reveals only the clipped description', async ({ page, mockApi }) => {
            const long = '按出版年代、作者与馆藏位置整理读书笔记。'.repeat(15);
            mockApi.respond('GET', collection, { json: { skills: [note,
                { id: 'library-index', name: '书目索引', description: long }], total: 2 } });
            const main = await visit(page, 'skills-management');
            const title = main.getByText(note.name, { exact: true });
            await expect(title).toBeVisible();
            await expect(title).toHaveCSS('font-weight', '600');
            const short = main.getByText(note.description, { exact: true });
            const clipped = main.getByText(long, { exact: true });
            expect((await short.boundingBox()).y).toBeGreaterThan((await title.boundingBox()).y);
            const isClipped = locator => locator.evaluate(el => el.scrollWidth > el.clientWidth);
            expect(await isClipped(short)).toBe(false);
            expect(await isClipped(clipped)).toBe(true);
            await expect(clipped).toHaveCSS('text-overflow', 'ellipsis');
            await expect(short).toHaveCSS('color', colorScheme === 'dark' ? 'rgb(146, 159, 181)' : 'rgb(115, 127, 147)');
            await clipped.hover();
            const tips = page.locator('.cs-skill-summary-tooltip');
            const tip = tips.filter({ hasText: long });
            await expect(tip).toBeVisible();
            await expect(tip).toHaveText(long);
            const bubble = await tip.boundingBox();
            expect(bubble.x).toBeGreaterThanOrEqual(0);
            expect(bubble.x + bubble.width).toBeLessThanOrEqual(width + 1);
            await page.mouse.move(0, 0);
            await expect(tip).toBeHidden();
            await short.hover({ timeout: 3000 });
            await expect(tips.filter({ hasText: note.description })).toHaveCount(0);
            const header = main.locator('.cs-page-header');
            const refresh = await header.getByRole('button', { name: '刷新', exact: true }).boundingBox();
            const create = await header.getByRole('button', { name: '新建技能', exact: true }).boundingBox();
            expect(create.x - refresh.x - refresh.width).toBeCloseTo(8, 0);
            expect(mockApi.calls('GET', collection).every(r => r.query === '?limit=20&offset=0')).toBe(true);
            expect(mockApi.writes()).toEqual([]);
        });
    });
}

test.describe('library account with delete permission', () => {
    test.use({ appPermissions: ['auth:self', 'skills:read', 'skills:delete'] });

    test('cancels and returns focus without a DELETE', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        const trigger = deleteButton(main);
        await trigger.press('Enter');
        const dialog = page.getByRole('dialog').filter({ hasText: heading });
        await expect(dialog).toContainText('该技能目录及其全部文件会被移除。');
        await dialog.getByRole('button', { name: '取消', exact: true }).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
    });

    test('can cancel while a mock DELETE is pending without resubmitting it', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        const trigger = deleteButton(main);
        let release;
        const pending = new Promise(resolve => { release = resolve; });
        mockApi.respond('DELETE', record, async () => {
            await pending;
            return { status: 503, json: { error: '图书笔记暂未移除' } };
        });
        try {
            await trigger.press('Enter');
            const dialog = page.getByRole('dialog').filter({ hasText: heading });
            await dialog.getByRole('button', { name: '确定', exact: true }).click();
            await expect.poll(() => mockApi.calls('DELETE', record).length).toBe(1);
            const cancel = dialog.getByRole('button', { name: '取消', exact: true });
            await expect(cancel).toBeEnabled();
            await cancel.press('Enter');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
        } finally { release(); }
        await expect.poll(() => mockApi.calls('DELETE', record)[0]?.fulfilled).toBe(true);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(mockApi.calls('DELETE', record)).toHaveLength(1);
    });

    test('late success from a cancelled dialog leaves the reopened request pending', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        const trigger = deleteButton(main);
        let releaseFirst, releaseSecond;
        const first = new Promise(resolve => { releaseFirst = resolve; });
        const second = new Promise(resolve => { releaseSecond = resolve; });
        mockApi.respond('DELETE', record, async () => {
            await first;
            return { json: {} };
        });
        const dialog = page.getByRole('dialog').filter({ hasText: heading });
        const confirm = dialog.getByRole('button', { name: '确定', exact: true });
        const cancel = dialog.getByRole('button', { name: '取消', exact: true });
        const calls = () => mockApi.calls('DELETE', record);
        try {
            await trigger.press('Enter');
            await confirm.click();
            await expect.poll(() => calls().length).toBe(1);
            await cancel.press('Enter');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
            await trigger.press('Enter');
            await expect(confirm).toBeEnabled();
            await expect(confirm).not.toHaveCSS('pointer-events', 'none');
            await expect(dialog.getByRole('alert')).toHaveCount(0);
            mockApi.respond('DELETE', record, async () => {
                await second;
                return { status: 503, json: { error: '第二次读书笔记回调失败' } };
            });
            await confirm.click();
            await expect.poll(() => calls().length).toBe(2);
            releaseFirst();
            await expect(page.getByText('已删除', { exact: true })).toBeVisible();
            await expect(dialog).toBeVisible();
            await expect(confirm).toHaveCSS('pointer-events', 'none');
            await expect(cancel).toBeEnabled();
        } finally {
            releaseFirst();
            releaseSecond();
        }
        await expect.poll(() => calls().map(r => r.status)).toEqual([200, 503]);
        await expect(confirm).not.toHaveCSS('pointer-events', 'none');
        await expect(dialog.getByRole('alert')).toHaveCount(0);
        await cancel.press('Enter');
        await expect(trigger).toBeFocused();
    });

    test('catalog dialog can close by Escape or its close button', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        const trigger = deleteButton(main);
        const dialog = page.getByRole('dialog').filter({ hasText: heading });
        await trigger.press('Enter');
        await expect(dialog).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        await trigger.press('Enter');
        await dialog.getByRole('button', { name: /^(关闭|Close)$/i }).click();
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
    });

    test('failed mock DELETE retains the original dialog and retry reloads the list', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        const before = mockApi.calls('GET', collection).length;
        const trigger = deleteButton(main);
        let release;
        const pending = new Promise(resolve => { release = resolve; });
        mockApi.respond('DELETE', record, async () => {
            await pending;
            return { status: 503, json: { error: '图书笔记暂未移除' } };
        });
        await trigger.click();
        const dialog = page.getByRole('dialog').filter({ hasText: heading });
        const ok = dialog.getByRole('button', { name: '确定', exact: true });
        const cancel = dialog.getByRole('button', { name: '取消', exact: true });
        try {
            await ok.click();
            await expect.poll(() => mockApi.calls('DELETE', record).length).toBe(1);
            await expect(dialog).toBeVisible();
            expect(mockApi.calls('GET', collection)).toHaveLength(before);
            await expect(ok).toHaveCSS('pointer-events', 'none');
            await expect(cancel).toBeEnabled();
            expect(mockApi.calls('DELETE', record)).toHaveLength(1);
        } finally { release(); }
        await expect.poll(() => mockApi.calls('DELETE', record)[0]?.fulfilled).toBe(true);
        await expect(ok).toBeEnabled();
        await expect(ok).not.toHaveCSS('pointer-events', 'none');
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole('alert')).toHaveCount(0);
        await expect(page.getByText('图书笔记暂未移除', { exact: true })).toHaveCount(0);
        expect(mockApi.calls('GET', collection)).toHaveLength(before);
        await expect(page.getByText('已删除', { exact: true })).toHaveCount(0);
        mockApi.respond('DELETE', record, { json: {} });
        mockApi.respond('GET', collection, { json: { skills: [], total: 0 } });
        await ok.click();
        await expect(dialog).toBeHidden();
        await expect(page.getByText('已删除', { exact: true })).toBeVisible();
        await expect(trigger).toHaveCount(0);
        expect(mockApi.calls('DELETE', record).map(r => r.status)).toEqual([503, 200]);
        expect(mockApi.calls('GET', collection)).toHaveLength(before + 1);
    });
});
