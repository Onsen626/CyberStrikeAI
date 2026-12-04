import { expect, label, test, visit } from './fixtures.mjs';

test.use({ appPermissions: ['files:read'] });
const collection = '/api/chat-uploads';
const textPath = collection + '/content', imagePath = collection + '/download';
const file = (name, size) => ({ name, relativePath: 'reading/' + name, size });
const book = file('poetry.txt', 1024), cover = file('cover.png', 68), archive = file('books.zip', 256);
const plain = '第一章\n<em>春日诗选</em>';
const fixedImage = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXT8AAAAASUVORK5CYII=', 'base64');

async function library(page, mockApi) {
    const downloads = [];
    page.on('download', event => downloads.push(event.suggestedFilename()));
    mockApi.respond('GET', collection, { json: { files: [book, cover, archive], total: 3, folders: [] } });
    const main = await visit(page, 'chat-files');
    return {
        open: async item => {
            const trigger = main.getByRole('button', { name: item.name, exact: true });
            await trigger.press('Enter');
            const dialog = page.getByRole('dialog', { name: item.name, exact: true });
            await expect(dialog).toBeVisible();
            return { dialog, close: async () => {
                await page.keyboard.press('Escape');
                await expect(dialog).toBeVisible();
                await dialog.getByRole('button', { name: label('common.close'), exact: true }).press('Enter');
                await expect(dialog).toBeHidden();
                await expect(trigger).toBeFocused();
            } };
        },
        checkReads: expected => {
            expect(downloads).toEqual([]);
            expect(mockApi.writes()).toEqual([]);
            const reads = mockApi.requests.filter(r => !['/api/auth/validate', '/api/notifications/summary', collection].includes(r.path));
            expect(reads.map(r => [r.method, r.path, new URLSearchParams(r.query).get('path')])).toEqual(expected);
        }
    };
}

test('pending text preview retains metadata, loading space, literal lines and keyboard return', async ({ page, mockApi }) => {
    const { open, checkReads } = await library(page, mockApi);
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    mockApi.respond('GET', textPath, async () => { await pending; return { json: { content: plain } }; });
    const { dialog, close } = await open(book);
    try {
        const meta = dialog.locator('.chat-files-preview-meta');
        const path = meta.getByText(book.relativePath, { exact: true });
        await expect(meta.getByText('1.0 KB', { exact: true })).toBeVisible();
        await expect(path).toHaveCSS('font-size', '12px');
        await expect(path).toHaveCSS('line-height', '16px');
        await expect(meta.getByRole('button', { name: label('chatFilesPage.copyPath'), exact: true })).toBeVisible();
        const loader = dialog.locator('.chat-files-preview-loading');
        await expect(loader).toHaveCSS('height', '84px');
        await expect.soft(dialog.getByRole('status', { name: label('common.loading'), exact: true })).toBeVisible({ timeout: 800 });
        await expect.soft(loader.locator('[data-slot=skeleton]')).toBeVisible({ timeout: 800 });
    } finally { release(); }
    const pre = dialog.locator('pre');
    await expect(pre).toHaveText(plain);
    await expect(pre.locator('em')).toHaveCount(0);
    await expect(pre).toHaveCSS('white-space', 'pre-wrap');
    await expect(dialog.getByRole('status')).toHaveCount(0);
    await close();
    checkReads([['GET', textPath, book.relativePath]]);
});

test('image, image error, binary hint and rejected text keep their respective displays', { tag: '@mobile' }, async ({ page, mockApi }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const { open, checkReads } = await library(page, mockApi);
    mockApi.respond('GET', imagePath, { contentType: 'image/png', body: fixedImage });
    const picture = await open(cover);
    const img = picture.dialog.getByRole('img', { name: cover.name });
    await expect.poll(() => img.evaluate(el => el.naturalWidth)).toBe(1);
    await expect(img).toHaveCSS('object-fit', 'contain');
    expect((await picture.dialog.boundingBox()).width).toBeLessThanOrEqual(390);
    await picture.close();

    mockApi.fail('GET', imagePath, '图书封面预览失败');
    const failed = await open(cover);
    await expect(failed.dialog.getByText('图书封面预览失败', { exact: true })).toBeVisible();
    await expect(failed.dialog.locator('img')).toHaveCount(0);
    await failed.close();
    mockApi.fail('GET', textPath, '正文不可读');
    for (const item of [archive, book]) {
        const { dialog, close } = await open(item);
        await expect(dialog.getByText(label('chatFilesPage.editBinaryHint'), { exact: true })).toBeVisible();
        await expect(dialog.getByText('正文不可读', { exact: true })).toHaveCount(0);
        await expect(dialog.locator('pre,img')).toHaveCount(0);
        await close();
    }
    checkReads([['GET', imagePath, cover.relativePath], ['GET', imagePath, cover.relativePath], ['GET', textPath, book.relativePath]]);
});
