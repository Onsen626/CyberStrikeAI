import { expect, test, visit } from './fixtures.mjs';

const path = '/api/chat-uploads';
const book = { name: '秋日书目.txt', relativePath: '图书馆/秋日书目.txt', size: 24 };
const response = { files: [book], total: 1 };
const fileEvents = new WeakMap();
test.beforeEach(({ page }) => {
    const events = [];
    fileEvents.set(page, events);
    page.on('filechooser', () => events.push('filechooser'));
    page.on('download', () => events.push('download'));
});
async function open(page, mockApi) {
    mockApi.respond('GET', path, { json: response });
    mockApi.respond('GET', path + '/content', { json: { content: '图书馆固定示例。' } });
    const main = await visit(page, 'chat-files');
    const header = main.locator('.cs-page-header');
    return { main, controls: ['导出当前结果', '新建文件夹', '上传文件', '刷新'].map(name =>
        header.getByRole('button', { name: new RegExp(name + '$') })) };
}

test.afterEach(({ page, mockApi }) => {
    expect(fileEvents.get(page)).toEqual([]);
    expect(mockApi.requests.every(r => r.method === 'GET' &&
        ['/api/auth/validate', '/api/notifications/summary', path, path + '/content'].includes(r.path))).toBe(true);
});

test.describe('read only', () => {
    test.use({ appPermissions: ['files:read'] });
    test('keeps disabled controls and pending refresh pointer and keyboard behavior', async ({ page, mockApi }) => {
        const { controls: [exp, create, upload, refresh] } = await open(page, mockApi);
        await expect(create).toBeDisabled();
        await expect(upload).toBeDisabled();
        await expect(exp).toBeEnabled();
        const fileInput = page.locator('#page-chat-files input[type=file]');
        await expect(fileInput).toBeHidden();
        await expect(fileInput).toHaveAttribute('multiple', '');
        const icon = refresh.locator('svg');
        await expect(icon).toHaveCSS('animation-name', 'none');
        const measurements = async () => refresh.evaluate(el => [el.offsetWidth, el.offsetHeight]);
        const original = [76, 32];
        expect(await measurements()).toEqual(original);
        const reads = () => mockApi.calls('GET', path);
        const count = reads().length;
        let release;
        const held = new Promise(resolve => { release = resolve; });
        mockApi.respond('GET', path, async () => { await held; return { json: response }; });
        await exp.focus();
        await page.keyboard.press('Tab');
        await expect(refresh).toBeFocused();
        try {
            await refresh.click();
            await expect.poll(() => reads().length).toBe(count + 1);
            await expect(icon).not.toHaveCSS('animation-name', 'none');
            await expect(refresh).toBeFocused();
            await expect(refresh).toBeEnabled();
            expect(await measurements()).toEqual(original);
            for (const [i, key] of ['Enter', 'Space'].entries()) {
                await page.keyboard.press(key);
                await expect.poll(() => reads().length).toBe(count + i + 2);
            }
            const box = await refresh.boundingBox();
            const point = [box.x + box.width / 2, box.y + box.height / 2];
            expect(await refresh.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)), point)).toBe(false);
            await page.mouse.click(...point);
            expect(reads()).toHaveLength(count + 3);
            await expect(refresh).not.toBeFocused();
            await refresh.focus();
        } finally { release(); }
        await expect(icon).toHaveCSS('animation-name', 'none');
        await expect(refresh).toBeFocused();
        await refresh.click();
        await expect.poll(() => reads().length).toBe(count + 4);
        const query = Object.fromEntries(new URLSearchParams(reads().at(-1).query));
        expect(query).toEqual({ page: '1', pageSize: '20' });
        await expect(refresh).toHaveClass(/cs-fluid-control/, { timeout: 500 });
    });
});

test.describe('editable', () => {
    test.use({ appPermissions: ['files:read', 'files:write'] });
    test('keeps toolbar order and preview footer focus without file actions', { tag: '@mobile' }, async ({ page, mockApi }) => {
        await page.setViewportSize({ width: 390, height: 850 });
        const { controls, main } = await open(page, mockApi);
        for (const button of controls) await expect(button).toBeEnabled();
        expect(await Promise.all(controls.map(button => button.evaluate(el => [el.offsetWidth, el.offsetHeight]))))
            .toEqual([[108, 32], [118, 32], [104, 32], [76, 32]]);
        await controls[0].focus();
        for (const button of controls.slice(1)) {
            await page.keyboard.press('Tab');
            await expect(button).toBeFocused();
        }
        const filename = main.getByRole('button', { name: book.name, exact: true });
        await filename.press('Enter');
        const dialog = page.getByRole('dialog', { name: book.name });
        await expect(dialog.locator('pre')).toHaveText('图书馆固定示例。');
        const download = dialog.getByRole('button', { name: '下载', exact: true });
        const downloadClass = await download.getAttribute('class');
        await expect(download).toBeEnabled();
        expect(await download.evaluate(el => [el.offsetWidth, el.offsetHeight])).toEqual([52, 32]);
        await dialog.focus();
        await page.keyboard.press('Shift+Tab');
        await expect(download).toBeFocused();
        await dialog.getByRole('button', { name: '关闭', exact: true }).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(filename).toBeFocused();
        expect(mockApi.calls('GET', path + '/content').map(r => new URLSearchParams(r.query).get('path'))).toEqual([book.relativePath]);
        for (const button of controls) await expect(button).toHaveClass(/cs-fluid-control/, { timeout: 500 });
        expect(downloadClass).toMatch(/cs-fluid-control/);
    });
});
