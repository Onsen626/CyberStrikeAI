import { expect, test, visit, paginationLabel } from './fixtures.mjs';

const catalog = '/api/workflows';
const pending = '/api/workflows/runs/pending';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', catalog, pending]);
const id = n => String(n).padStart(2, '0');
const stamp = '2026-05-02T08:00:00Z';
const workflows = Array.from({ length: 26 }, (_, i) => ({
    id: 'book-index-' + id(i + 1), name: '书目目录 ' + id(i + 1),
    description: i < 23 ? '纸本馆藏' : '数字馆藏', enabled: i !== 1,
    version: 2, updated_at: stamp, graph_json: '{"nodes":[],"edges":[]}'
}));
const runs = Array.from({ length: 26 }, (_, i) => ({
    id: 'book-task-' + id(i + 1), workflow_id: '书目复核任务 ' + id(i + 1),
    status: 'catalog_review', started_at: stamp
}));

test.use({ appPermissions: ['auth:self', 'workflow:read'] });

async function open(page, mockApi, width, theme, query) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.clock.install();
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', catalog, { json: { workflows } });
    mockApi.respond('GET', pending, { json: { runs } });
    const main = await visit(page, 'workflows?' + query);
    const tabs = main.getByRole('tablist');
    return {
        main, tabs, catalogTab: tabs.getByRole('tab', { name: '工作流列表', exact: true }),
        runsTab: tabs.getByRole('tab', { name: '运行历史', exact: true }),
        table: main.getByRole('grid'),
        search: main.getByPlaceholder('搜索工作流…'),
        catalogReads: () => mockApi.calls('GET', catalog).length,
        pendingReads: () => mockApi.calls('GET', pending).length
    };
}

const range = (main, start, end, total) => main.getByText(`显示第 ${start} 条-第 ${end} 条，共 ${total} 条`, { exact: true });
const next = main => main.getByRole('button', { name: paginationLabel('next'), exact: true });

async function size20ThenSecondPage(page, main, total) {
    await main.getByText('每页条数：10', { exact: true }).click();
    await page.getByRole('option', { name: /每页条数：20$/ }).click();
    await expect(range(main, 1, 20, total)).toBeVisible();
    await next(main).press('Enter');
    await expect(range(main, 21, total, total)).toBeVisible();
}

async function tabState(catalogTab, runsTab, expected) {
    await expect(catalogTab).toHaveAttribute('aria-selected', expected === 'list' ? 'true' : 'false');
    await expect(runsTab).toHaveAttribute('aria-selected', expected === 'runs' ? 'true' : 'false');
}

function tabGeometry(el) {
    const main = el.closest('#main-content').getBoundingClientRect();
    const list = el.getBoundingClientRect();
    const coords = rect => [rect.x - main.x, rect.y - main.y, rect.width, rect.height].map(n => Math.round(n * 100) / 100);
    const item = tab => {
        const css = getComputedStyle(tab);
        return {
            box: coords(tab.getBoundingClientRect()),
            style: [css.fontSize, css.lineHeight, css.fontWeight, css.color, css.padding, css.borderBottomWidth]
        };
    };
    const card = el.closest('.workflow-page').querySelector('.cs-section-card').getBoundingClientRect();
    return { list: coords(list), tabs: [...el.querySelectorAll('[role="tab"]')].map(item), panelTop: Math.round((card.y - list.y) * 100) / 100 };
}

test.afterEach(async ({ page, mockApi }) => {
    await expect(page).toHaveURL(/#\/workflows(?:\?(?!.*(?:[?&]?(?:id|run)=)).*)?$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(mockApi.requests.every(req => req.method === 'GET' && allowed.has(req.path))).toBe(true);
    expect(mockApi.writes()).toEqual([]);
    for (const [path, query] of [[catalog, '?includeDisabled=true'], [pending, '']]) {
        const calls = mockApi.calls('GET', path);
        expect(calls.length).toBeGreaterThan(0);
        expect([...new Set(calls.map(call => call.query))]).toEqual([query]);
    }
});

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: manual tab focus, query lifecycles and separate table pagination`, async ({ page, mockApi }, testInfo) => {
        const { main, tabs, catalogTab, runsTab, table, search, catalogReads, pendingReads } =
            await open(page, mockApi, width, theme, 'fixture=books');
        await expect(tabs.getByRole('tab')).toHaveCount(2);
        await expect(range(main, 1, 10, 26)).toBeVisible();
        await tabState(catalogTab, runsTab, 'list');
        const reads = catalogReads();
        expect(reads).toBeGreaterThan(0);
        expect(pendingReads()).toBe(reads);
        await page.evaluate(() => document.fonts.ready);
        const geometry = await tabs.evaluate(tabGeometry);
        console.log('workflow-tabs geometry', width, JSON.stringify(geometry));
        const desktop = width === 1440;
        const [x, y] = desktop ? [28, 243] : [16, 359.59];
        expect(geometry).toEqual({
            list: [x, y, desktop ? 1160 : 358, 53],
            tabs: [
                { box: [x, y, 74, 52], style: ['14px', '20px', '600', desktop ? 'rgb(25, 36, 56)' : 'rgb(232, 237, 246)', '16px 4px 14px 0px', '2px'] },
                { box: [x + 98, y, 64, 52], style: ['14px', '20px', '400', desktop ? 'rgb(115, 127, 147)' : 'rgb(146, 159, 181)', '16px 4px 14px', '2px'] }
            ],
            panelTop: 75
        });
        await tabs.screenshot({ path: testInfo.outputPath('tabs.png'), animations: 'disabled' });

        await expect(main.getByRole('button', { name: /导入本地包$/ })).toBeDisabled();
        await expect(main.getByRole('button', { name: /新建工作流$/ })).toBeDisabled();
        await expect(table.getByRole('button', { name: '详情', exact: true })).toHaveCount(10);
        await expect(table.getByRole('button', { name: '导出', exact: true })).toHaveCount(10);
        await expect(table.getByRole('button', { name: '编辑', exact: true }).first()).toBeDisabled();
        await expect(table.getByRole('button', { name: '删除', exact: true }).first()).toBeDisabled();
        await search.fill('纸本馆藏');
        await expect(range(main, 1, 10, 23)).toBeVisible();
        await size20ThenSecondPage(page, main, 23);

        await catalogTab.focus();
        await page.keyboard.press('ArrowRight');
        await expect(runsTab).toBeFocused();
        const focusOutline = await runsTab.evaluate(el => {
            const style = getComputedStyle(el);
            return [style.outlineStyle, style.outlineWidth, style.outlineColor, style.outlineOffset];
        });
        console.log('workflow-tabs focus', width, JSON.stringify(focusOutline));
        expect(focusOutline).toEqual(['solid', '2px', desktop ? 'rgb(214, 226, 255)' : 'rgb(50, 72, 109)', '-1px']);
        await tabState(catalogTab, runsTab, 'list');
        await page.keyboard.press('Tab');
        await expect(search).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(catalogTab).toBeFocused();
        await page.keyboard.press('End');
        await expect(runsTab).toBeFocused();
        await page.keyboard.press('Home');
        await expect(catalogTab).toBeFocused();
        await page.keyboard.press('ArrowLeft');
        await expect(runsTab).toBeFocused();
        await expect(page).toHaveURL(/#\/workflows\?fixture=books$/);
        expect([catalogReads(), pendingReads()]).toEqual([reads, reads]);
        await page.keyboard.press('Enter');

        await expect(page).toHaveURL(/#\/workflows\?fixture=books&tab=runs$/);
        await tabState(catalogTab, runsTab, 'runs');
        await expect(runsTab).toBeFocused();
        await expect(range(main, 1, 10, 26)).toBeVisible();
        await expect(table).toHaveCount(1);
        await expect(table.getByRole('columnheader').first()).toHaveText('运行');
        await expect(search).toHaveCount(0);
        await expect(table.getByRole('button', { name: '详情', exact: true })).toHaveCount(10);
        await expect(table.getByRole('button', { name: /^(通过|拒绝)$/ })).toHaveCount(0);
        await page.keyboard.press('Tab');
        await expect(main.getByRole('button', { name: /刷新$/ }).last()).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(runsTab).toBeFocused();
        const entered = pendingReads();
        expect([catalogReads(), entered]).toEqual([reads, reads * 2]);
        await size20ThenSecondPage(page, main, 26);
        expect(pendingReads()).toBe(entered);
        await page.clock.fastForward(15_000);
        await expect.poll(pendingReads).toBe(entered + 1);
        await expect(range(main, 1, 20, 26)).toBeVisible();
        await next(main).press('Enter');
        await expect(range(main, 21, 26, 26)).toBeVisible();

        await runsTab.focus();
        await page.keyboard.press('Home');
        await expect(catalogTab).toBeFocused();
        await page.keyboard.press('Space');
        await expect(page).toHaveURL(/#\/workflows\?fixture=books&tab=list$/);
        await tabState(catalogTab, runsTab, 'list');
        await expect(range(main, 1, 10, 23)).toBeVisible();
        await expect(search).toHaveValue('纸本馆藏');
        await expect(table).toHaveCount(1);
        expect([catalogReads(), pendingReads()]).toEqual([reads, entered + 1]);
        await page.clock.fastForward(15_000);
        expect(pendingReads()).toBe(entered + 1);

        await page.goBack();
        await expect(page).toHaveURL(/#\/workflows\?fixture=books&tab=runs$/);
        await tabState(catalogTab, runsTab, 'runs');
        await expect(range(main, 1, 10, 26)).toBeVisible();
        expect([catalogReads(), pendingReads()]).toEqual([reads, entered + 1 + reads]);
        await page.goForward();
        await expect(page).toHaveURL(/#\/workflows\?fixture=books&tab=list$/);
        await expect(range(main, 1, 10, 23)).toBeVisible();
        expect([catalogReads(), pendingReads()]).toEqual([reads, entered + 1 + reads]);
        console.log('workflow-tabs reads', width, JSON.stringify({
            initialCatalog: reads, initialPending: reads, onRuns: entered - reads,
            poll: 1, runHistoryReentry: reads, finalCatalog: catalogReads(), finalPending: pendingReads()
        }));
    });
}

test('a direct runs link selects the existing runs list and leaves the catalog fetch shared', async ({ page, mockApi }) => {
    const { main, table, catalogTab, runsTab, catalogReads, pendingReads } =
        await open(page, mockApi, 1440, 'light', 'tab=runs&fixture=books');
    await tabState(catalogTab, runsTab, 'runs');
    await expect(range(main, 1, 10, 26)).toBeVisible();
    await expect(table.getByRole('columnheader').first()).toHaveText('运行');
    const reads = catalogReads();
    expect(reads).toBeGreaterThan(0);
    expect(pendingReads()).toBe(2 * reads);
    await catalogTab.click();
    await expect(page).toHaveURL(/#\/workflows\?tab=list&fixture=books$/);
    await tabState(catalogTab, runsTab, 'list');
    await expect(table.getByRole('columnheader').first()).toHaveText('名称');
    expect([catalogReads(), pendingReads()]).toEqual([reads, 2 * reads]);
});

test('an unrecognized tab query displays the catalog without rewriting the link', async ({ page, mockApi }) => {
    const { main, table, catalogTab, runsTab, catalogReads, pendingReads } =
        await open(page, mockApi, 1440, 'light', 'tab=books&fixture=books');
    await tabState(catalogTab, runsTab, 'none');
    await expect(range(main, 1, 10, 26)).toBeVisible();
    await expect(table.getByRole('columnheader').first()).toHaveText('名称');
    await expect(page).toHaveURL(/#\/workflows\?tab=books&fixture=books$/);
    expect(pendingReads()).toBe(catalogReads());
});
