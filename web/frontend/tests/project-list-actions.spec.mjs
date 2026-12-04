import { expect, test, visit } from './fixtures.mjs';

const projects = [
    { id: 'library-a', name: '城市书目', description: '总目录', status: 'active' },
    { id: 'library-b', name: '馆藏图鉴', description: '珍本书籍', status: 'active', pinned: true },
    { id: 'library-c', name: '旧版索引', description: '旧版书籍', status: 'archived' }
];
async function open(page, mockApi) {
    mockApi.respond('GET', '/api/projects', { json: { projects, total: projects.length } });
    mockApi.respond('GET', '/api/projects/dashboard-summary', { json: {} });
    for (const p of projects) for (const [path, json] of [['', p], ['/stats', {}], ['/facts', []]])
        mockApi.respond('GET', '/api/projects/' + p.id + path, { json });
    const main = await visit(page, 'projects');
    const card = main.locator('.project-list-card');
    const row = name => card.getByRole('row').filter({ hasText: name });
    const refresh = main.getByRole('button', { name: /刷新$/ }).first();
    const create = main.getByRole('button', { name: /新建项目$/ });
    await expect(page).toHaveURL(/id=library-a/);
    return { row, refresh, create, card };
}
test.afterEach(async ({ mockApi }) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.every(r => r.method === 'GET')).toBe(true);
});

test.describe('library project actions', () => {
    test.use({ appPermissions: ['auth:self', 'project:read', 'project:write', 'project:delete'] });

    test('header and row actions open and cancel without selecting the acted-on row', async ({ page, mockApi }) => {
        const { row, refresh, create } = await open(page, mockApi);
        const before = mockApi.calls('GET', '/api/projects').length;
        await refresh.press('Enter');
        await expect.poll(() => mockApi.calls('GET', '/api/projects').length).toBe(before + 1);
        for (const [trigger, title, key] of [
            [create, '新建项目', 'Enter'],
            [row('馆藏图鉴').getByRole('button', { name: '编辑' }), '编辑项目', 'Enter'],
            [row('馆藏图鉴').getByRole('button', { name: '归档' }), '归档', 'click'],
            [row('旧版索引').getByRole('button', { name: '恢复' }), '恢复为进行中', 'Space'],
            [row('馆藏图鉴').getByRole('button', { name: '删除' }), '删除项目', 'click']
        ]) {
            if (key === 'click') await trigger.click(); else await trigger.press(key);
            const dialog = page.getByRole('dialog', { name: title, exact: true });
            await expect(dialog).toBeVisible();
            if (title === '编辑项目') await expect(dialog.getByLabel(/项目名称/)).toHaveValue('馆藏图鉴');
            await dialog.getByRole('button', { name: '取消', exact: true }).press('Enter');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
            await expect(page).toHaveURL(/id=library-a&tab=facts/);
        }
        expect(mockApi.calls('GET', '/api/projects/library-b')).toHaveLength(0);
        expect(mockApi.calls('GET', '/api/projects/library-c')).toHaveLength(0);
        // The ordinary cell in the same row still selects that specific project.
        await row('馆藏图鉴').getByText('馆藏图鉴', { exact: true }).click();
        await expect(page).toHaveURL(/id=library-b&tab=facts/);
        await expect.poll(() => mockApi.calls('GET', '/api/projects/library-b').length).toBeGreaterThan(0);
    });

    test('pending refresh retains pointer and keyboard behavior, dimensions and focus', async ({ page, mockApi }, testInfo) => {
        const { refresh, create } = await open(page, mockApi);
        const counts = () => ['/api/projects', '/api/projects/dashboard-summary'].map(path => mockApi.calls('GET', path).length);
        const before = counts();
        const icon = refresh.locator('svg');
        await expect(icon).toHaveCSS('animation-name', 'none');
        const dimensions = async () => {
            const { width, height } = await refresh.boundingBox();
            return [width, height];
        };
        expect(await dimensions()).toEqual([76, 32]);
        let release;
        const hold = new Promise(resolve => { release = resolve; });
        mockApi.respond('GET', '/api/projects', async () => {
            await hold;
            return { json: { projects, total: projects.length } };
        });
        const observations = [];
        try {
            for (const [index, action] of ['click', 'Enter', 'Space'].entries()) {
                if (action === 'click') await refresh.click(); else await page.keyboard.press(action);
                await expect.poll(counts).toEqual(before.map(n => n + index + 1));
                await expect(icon).toBeVisible();
                await expect(icon).not.toHaveCSS('animation-name', 'none');
                await expect(refresh).toBeEnabled();
                await expect(refresh).toBeFocused();
                await expect(refresh.getByText('刷新', { exact: true })).toBeVisible();
                expect(await dimensions()).toEqual([76, 32]);
                observations.push({ action, counts: counts().map((n, i) => n - before[i]) });
            }
            // Click the original screen coordinates even when loading removes the button from pointer hit testing.
            const box = await refresh.boundingBox();
            const x = box.x + box.width / 2, y = box.y + box.height / 2;
            expect(await refresh.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)), [x, y])).toBe(false);
            await page.mouse.click(x, y);
            await expect(refresh).not.toBeFocused();
            expect(counts()).toEqual(before.map(n => n + 3));
            observations.push({ action: 'pending pointer click', counts: counts().map((n, i) => n - before[i]) });
            await refresh.focus();
            await page.keyboard.press('Tab');
            await expect(create).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(refresh).toBeFocused();
        } finally {
            release();
            await testInfo.attach('pending-refresh', { body: JSON.stringify(observations), contentType: 'application/json' });
        }
        await expect.poll(() => mockApi.calls('GET', '/api/projects').every(r => r.fulfilled)).toBe(true);
        await expect(refresh).toBeFocused();
        expect(counts()).toEqual(before.map(n => n + 3));
        await expect(icon).toHaveCSS('animation-name', 'none');
        await refresh.click();
        await expect.poll(counts).toEqual(before.map(n => n + 4));
    });

    test('narrow screen retains the row action keyboard order and cancel focus', async ({ page, mockApi }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        const { row, refresh, create } = await open(page, mockApi);
        await refresh.focus();
        await page.keyboard.press('Tab');
        await expect(create).toBeFocused();
        const buttons = row('馆藏图鉴').getByRole('button');
        await buttons.nth(0).focus();
        await page.keyboard.press('Tab');
        await expect(buttons.nth(1)).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(buttons.nth(2)).toBeFocused();
        await page.keyboard.press('Space');
        const dialog = page.getByRole('dialog', { name: '删除项目' });
        await dialog.getByRole('button', { name: '取消' }).click();
        await expect(buttons.nth(2)).toBeFocused();
        await expect(page).toHaveURL(/id=library-a/);
    });

    test('preserves button and badge dimensions, order and row spacing', async ({ page, mockApi }, testInfo) => {
        const { row, refresh, create } = await open(page, mockApi);
        const record = row('馆藏图鉴');
        await expect(record.getByRole('button')).toHaveText(['编辑', '归档', '删除']);
        await expect(row('旧版索引').getByRole('button')).toHaveText(['编辑', '恢复', '删除']);
        const badge = (r, name) => r.locator('.semi-tag, .project-list-badge').filter({ hasText: name });
        const boxes = {};
        for (const [k, control] of [
            ['refresh', refresh], ['create', create], ['edit', record.getByRole('button').nth(0)],
            ['archive', record.getByRole('button').nth(1)], ['delete', record.getByRole('button').nth(2)],
            ['pinned', badge(record, '置顶')], ['active', badge(record, '进行中')], ['archived', badge(row('旧版索引'), '已归档')]
        ]) boxes[k] = await control.boundingBox();
        const shape = Object.fromEntries(Object.entries(boxes).map(([key, b]) => [key, [b.width, b.height]]));
        await testInfo.attach('list-action-dimensions', { body: JSON.stringify({ shape,
            headerGap: boxes.create.x - boxes.refresh.x - boxes.refresh.width,
            rowGap: boxes.archive.x - boxes.edit.x - boxes.edit.width }), contentType: 'application/json' });
        for (const [key, width, height] of [
            ['refresh', 76, 32], ['create', 117, 32], ['edit', 52, 24], ['archive', 52, 24],
            ['delete', 52, 24], ['pinned', 40, 20], ['active', 52, 20], ['archived', 52, 20]
        ]) {
            expect(Math.abs(shape[key][0] - width), key).toBeLessThan(1);
            expect(shape[key][1], key).toBe(height);
        }
        expect(boxes.create.x - boxes.refresh.x - boxes.refresh.width).toBe(8);
        expect(boxes.archive.x - boxes.edit.x - boxes.edit.width).toBe(2);
        expect(boxes.delete.x - boxes.archive.x - boxes.archive.width).toBe(2);
        await expect(record.getByRole('button').first()).toHaveClass(/cs-fluid-control/);
    });
});
for (const [title, extra, write, remove] of [
    ['read only', [], false, false], ['edit only', ['project:write'], true, false],
    ['delete only', ['project:delete'], false, true]
]) {
    test.describe(title, () => {
        test.use({ appPermissions: ['auth:self', 'project:read', ...extra] });
        test('keeps independent permission boundaries', async ({ page, mockApi }) => {
            const { row, create } = await open(page, mockApi);
            await expect(create).toBeEnabled({ enabled: write });
            for (const r of [row('馆藏图鉴'), row('旧版索引')]) {
                await expect(r.getByRole('button').nth(0)).toBeEnabled({ enabled: write });
                await expect(r.getByRole('button').nth(1)).toBeEnabled({ enabled: write });
                await expect(r.getByRole('button').nth(2)).toBeEnabled({ enabled: remove });
            }
        });
    });
}
