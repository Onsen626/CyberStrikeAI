import { expect, test, visit, paginationLabel } from './fixtures.mjs';

const path = '/api/chat-uploads';
const books = Array.from({ length: 42 }, (_, i) => {
    const name = `诗集目录-${i + 1}.pdf`;
    return { name, relativePath: `reading/${name}`, conversationId: 'book-club', projectId: 'poetry', source: 'upload', size: 500 };
});
test.use({ appPermissions: ['files:read'] });
async function open(page, mockApi) {
    mockApi.respond('GET', path, (_, url) => {
        const q = url.searchParams;
        const files = books.filter(book => (!q.has('conversation') || q.get('conversation') === book.conversationId)
            && (!q.has('project') || q.get('project') === book.projectId)
            && (!q.has('source') || q.get('source') === book.source) && book.name.includes(q.get('search') || ''));
        const size = q.get('pageSize') === 'all' ? files.length : Number(q.get('pageSize'));
        const offset = (Number(q.get('page')) - 1) * size;
        return { json: { files: files.slice(offset, offset + size), folders: ['reading'], total: files.length } };
    });
    const main = await visit(page, 'chat-files');
    const filters = main.locator('.chat-files-fields');
    const inputs = filters.getByRole('textbox');
    const menus = filters.getByRole('combobox');
    return { main, filters, id: inputs.nth(0), project: inputs.nth(1), name: inputs.nth(2), source: menus.first(), mode: menus.last() };
}
function metadataOnly(mockApi) {
    expect(mockApi.writes()).toEqual([]);
    expect([...new Set(mockApi.requests.map(r => r.path))].sort()).toEqual(
        ['/api/auth/validate', '/api/notifications/summary', path].sort());
}
const params = mock => Object.fromEntries(new URLSearchParams(mock.calls('GET', path).at(-1)?.query));
const first = { page: '1', pageSize: '20' };

test('page reset, immediate identifiers, delayed filename and clearing', async ({ page, mockApi }) => {
    // Install before loading React so the scheduler and the test share a clock.
    await page.clock.install({ time: new Date('2026-12-04T10:00:00Z') });
    const { main, id, project, name } = await open(page, mockApi);
    await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
    await expect.poll(() => params(mockApi)).toEqual({ ...first, page: '2' });
    await expect(main.getByRole('cell', { name: '诗集目录-21.pdf', exact: true })).toBeVisible();
    await id.fill('  book-club  ');
    await expect.poll(() => params(mockApi)).toEqual({ ...first, conversation: 'book-club' });
    await project.fill(' poetry ');
    const filter = { ...first, conversation: 'book-club', project: 'poetry' };
    await expect.poll(() => params(mockApi)).toEqual(filter);

    await page.clock.pauseAt(new Date('2026-12-04T10:05:00Z'));
    const reads = mockApi.calls('GET', path).length;
    await name.fill('x');
    await page.clock.runFor(200);
    await name.fill(' 目录 ');
    await page.clock.runFor(299);
    expect(mockApi.calls('GET', path)).toHaveLength(reads);
    await page.clock.runFor(1);
    await expect.poll(() => params(mockApi)).toEqual({ ...filter, search: '目录' });
    expect(mockApi.calls('GET', path)).toHaveLength(reads + 1);
    await page.clock.resume();
    await name.clear();
    await expect.poll(() => params(mockApi)).toEqual(filter);
    await project.clear();
    await id.clear();
    await expect.poll(() => params(mockApi)).toEqual(first);
    metadataOnly(mockApi);
    await expect(id).toHaveClass(/cs-fluid-text-field/, { timeout: 500 });
    await expect(project).toHaveClass(/cs-fluid-text-field/);
    await expect(name).toHaveClass(/cs-fluid-text-field/);
});

test('source and grouping retain list and folder queries; Escape cancels a keyboard choice', async ({ page, mockApi }) => {
    const { main, source, mode } = await open(page, mockApi);
    await source.press('Enter');
    await expect(page.getByRole('option')).toHaveCount(5);
    await expect(page.getByRole('listbox')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)', { timeout: 800 });
    await page.keyboard.press('Escape');
    await expect(source).toBeFocused();
    expect(params(mockApi)).toEqual(first);
    await expect(page.getByRole('listbox')).toBeHidden();
    await source.press('Enter');
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.keyboard.press('Home');
    await expect(page.getByRole('option').filter({ hasText: '全部' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('option').filter({ hasText: '对话附件' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => params(mockApi)).toEqual({ ...first, source: 'upload' });
    await expect(page.getByRole('listbox')).toBeHidden();
    await mode.click();
    await page.getByRole('option').filter({ hasText: '按文件夹' }).click();
    await expect.poll(() => params(mockApi)).toEqual({ source: 'upload', page: '1', pageSize: 'all' });
    await expect(main.getByRole('navigation', { name: 'breadcrumb', exact: true })).toBeVisible();
    await expect(page.getByRole('listbox')).toBeHidden();
    await mode.click();
    await page.getByRole('option').filter({ hasText: '平铺' }).click();
    await expect.poll(() => params(mockApi)).toEqual({ ...first, source: 'upload' });
    await expect(page.getByRole('listbox')).toBeHidden();
    await source.click();
    await page.getByRole('option').filter({ hasText: '全部' }).click();
    await expect.poll(() => params(mockApi)).toEqual(first);
    metadataOnly(mockApi);
    await expect(source).toHaveAccessibleName('来源', { timeout: 500 });
    await expect(mode).toHaveAccessibleName('分组方式');
});

test('mobile keeps five filter fields in order above the results', async ({ page, mockApi }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const { main, filters, id, project, name, source, mode } = await open(page, mockApi);
    const controls = [id, project, name, source, mode];
    const result = main.getByRole('table');
    await expect.poll(() => filters.locator('.chat-files-field').evaluateAll(nodes =>
        new Set(nodes.map(el => el.getBoundingClientRect().left)).size)).toBe(1);
    const boxes = await filters.locator('.chat-files-field').evaluateAll(els => els.map(el => {
        const b = el.getBoundingClientRect();
        return [b.left, b.top, b.width];
    }));
    expect(boxes.map(box => box[2])).toEqual([200, 200, 200, 160, 200]);
    expect(new Set(boxes.map(box => box[0])).size).toBe(1);
    expect(boxes.map(box => box[1])).toEqual(boxes.map(box => box[1]).sort((a,b) => a-b));
    expect((await result.boundingBox()).y).toBeGreaterThan(boxes.at(-1)[1]);
    for (const [i, control] of controls.entries()) {
        const box = await control.boundingBox();
        expect([box.width, box.height]).toEqual([boxes[i][2], 32]);
    }
    await id.focus();
    for (const next of controls.slice(1)) {
        await page.keyboard.press('Tab');
        await expect(next).toBeFocused();
    }
    metadataOnly(mockApi);
});
