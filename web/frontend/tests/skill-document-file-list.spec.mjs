import { expect, test, visit } from './fixtures.mjs';

const root = '/api/skills';
const note = { id: 'book-notes', name: '馆藏读书笔记', description: '按馆藏编号记录读书札记。' };
const record = root + '/' + note.id;
const names = ['序言.md', '图书笔记.md', ...Array.from({ length: 10 }, (_, i) => `读书记录-${i + 3}.md`)];
const files = [names[0], { path: names[1] }, { name: names[2] }, ...names.slice(3)];
test.use({ appPermissions: ['auth:self', 'skills:read'], reducedMotion: 'reduce' });
test.afterEach(async ({ mockApi }) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.filter(r => r.path.startsWith(root)).every(r =>
        r.method === 'GET' && [root, record + '/files', record + '/file'].includes(r.path) && r.fulfilled
    )).toBe(true);
});

async function open(page, mockApi, entries, unavailable = false) {
    mockApi.respond('GET', root, { json: { skills: [note], total: 1 } });
    mockApi.respond('GET', record + '/files', unavailable
        ? { status: 403, json: { error: '读书笔记列表无读取权限' } } : { json: { files: entries } });
    mockApi.respond('GET', record + '/file', (_, url) => ({
        json: { content: '# 虚构图书笔记\n读书记录：' + url.searchParams.get('path') }
    }));
    const main = await visit(page, 'skills-management');
    const launcher = main.getByRole('button', { name: '详情', exact: true });
    await launcher.press('Enter');
    const drawer = page.getByRole('dialog', { name: note.name, exact: true });
    await expect(drawer).toBeVisible();
    await expect.poll(() => mockApi.calls('GET', record + '/files').filter(r => r.fulfilled).length).toBe(1);
    return { drawer, launcher };
}

test('read-only file list keeps order, keyboard selection and scroll position', async ({ page, mockApi }, info) => {
    const { drawer, launcher } = await open(page, mockApi, files);
    const list = drawer.getByRole('list');
    const rows = list.getByRole('listitem');
    const buttons = rows.getByRole('button');
    await expect(buttons).toHaveText(names);
    await expect(buttons.first()).toHaveCSS('height', '28px');
    await expect(rows.first()).toHaveCSS('border-bottom-width', '1px');
    await expect(rows.last()).toHaveCSS('border-bottom-width', '0px');
    const measure = await rows.evaluateAll(items => items.map(row => {
        const computed = getComputedStyle(row), button = row.querySelector('button');
        const r = row.getBoundingClientRect(), b = button.getBoundingClientRect();
        return { padding: computed.padding, rule: computed.borderBottomColor, row: [r.width, r.height],
            button: [b.x - r.x, b.y - r.y, b.width, b.height] };
    }));
    await info.attach('file-layout', { body: JSON.stringify(measure), contentType: 'application/json' });
    for (const [i, item] of measure.entries()) {
        expect(item.padding).toBe('12px 24px');
        expect(item.row).toEqual([218, i === names.length - 1 ? 52 : 53]);
        expect(item.button.slice(0, 2)).toEqual([24, 12]);
        expect(item.button[3]).toBe(28);
        if (i < names.length - 1) expect(item.rule).toBe('rgba(36, 55, 88, 0.1)');
    }

    const scroll = () => list.evaluate(el => {
        let scrollbox = el.parentElement;
        while (getComputedStyle(scrollbox).overflowY !== 'auto') scrollbox = scrollbox.parentElement;
        return { top: scrollbox.scrollTop, height: scrollbox.clientHeight, total: scrollbox.scrollHeight };
    });
    expect(await scroll()).toMatchObject({ top: 0 });
    const original = await scroll();
    expect(original.height).toBe(418);
    expect(original.total).toBeGreaterThan(original.height);
    await page.keyboard.press('Tab');
    await expect(drawer.getByRole('button', { name: '关闭', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(buttons.first()).toBeFocused();
    for (let i = 1; i < names.length; i++) {
        await page.keyboard.press('Tab');
        await expect(buttons.nth(i)).toBeFocused();
    }
    const position = await scroll();
    expect(position.top).toBeGreaterThan(0);
    await page.keyboard.press('Enter');
    await expect(buttons.last()).toBeFocused();
    await expect(buttons.last()).toHaveAttribute('aria-pressed', 'true');
    const preview = drawer.getByRole('textbox', { name: names.at(-1), exact: true });
    await expect(preview).toHaveValue('# 虚构图书笔记\n读书记录：' + names.at(-1));
    await expect(preview).toBeDisabled();
    await expect(drawer.getByRole('button', { name: '保存', exact: true })).toHaveCount(0);
    expect(await scroll()).toEqual(position);
    await page.keyboard.press('Shift+Tab');
    await expect(buttons.nth(names.length - 2)).toBeFocused();
    await page.keyboard.press('Space');
    await expect(buttons.nth(names.length - 2)).toHaveAttribute('aria-pressed', 'true');
    await expect(buttons.last()).toHaveAttribute('aria-pressed', 'false');
    expect(mockApi.calls('GET', record + '/file').map(r => new URLSearchParams(r.query).get('path')))
        .toEqual(names.slice(-2).reverse());
    await drawer.getByRole('button', { name: '关闭', exact: true }).press('Enter');
    await expect(drawer).toBeHidden();
    await expect(launcher).toBeFocused();
});

for (const state of ['empty', 'unavailable']) {
    test(`${state} listing shows the original empty message and no file controls`, async ({ page, mockApi }, info) => {
        const { drawer } = await open(page, mockApi, [], state === 'unavailable');
        const empty = drawer.getByText('暂无文件', { exact: true });
        await expect(empty).toBeVisible();
        await expect(empty).toHaveCSS('padding', '12px 0px');
        await expect(empty).toHaveCSS('text-align', 'center');
        await info.attach('empty-layout', { body: JSON.stringify(await empty.boundingBox()), contentType: 'application/json' });
        expect((await empty.boundingBox()).height).toBe(44);
        await expect(drawer.getByRole('listitem')).toHaveCount(0);
        await expect(drawer.getByRole('button')).toHaveCount(1);
        await expect(drawer.getByText('选择左侧文件查看内容', { exact: true })).toBeVisible();
        expect(mockApi.calls('GET', record + '/file')).toEqual([]);
    });
}
