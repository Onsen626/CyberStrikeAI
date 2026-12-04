import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

const catalog = '/api/workflows';
const pending = '/api/workflows/runs/pending';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', catalog, pending]);
const numberText = number => String(number).padStart(2, '0');
const name = number => number === 1
    ? '馆藏目录 01 ' + '地方志与古籍版本登记'.repeat(8)
    : '馆藏目录 ' + numberText(number);
const records = Array.from({ length: 26 }, (_, index) => {
    const number = index + 1;
    return {
        id: 'library-index-' + numberText(number),
        name: name(number),
        description: number <= 21 ? '纸本馆藏' : '数字图书',
        enabled: number !== 2,
        validation_error: number === 2 ? '虚构馆藏登记尚未核对' : '',
        version: number === 2 ? null : 3,
        updated_at: number === 2 ? null : '2026-05-02T08:00:00Z',
        graph_json: number === 2 ? '{' : JSON.stringify({ nodes: [], edges: [] })
    };
});

test.use({ appPermissions: ['auth:self', 'workflow:read'] });

async function openCatalog(page, mockApi, width, theme, entries = records) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', catalog, { json: { workflows: entries } });
    mockApi.respond('GET', pending, { json: { runs: [] } });
    const main = await visit(page, 'workflows');
    const table = main.locator('.cs-table-scroll table');
    return {
        main, table, rows: table.locator('tbody tr'),
        search: main.getByPlaceholder(label('workflows.searchPlaceholder', '搜索工作流…')),
        refresh: main.getByRole('button', { name: /刷新$/ })
    };
}

const range = (main, first, last, total) => main.getByText(`显示第 ${first} 条-第 ${last} 条，共 ${total} 条`, { exact: true });
const visibleFirst = rows => rows.first().getByRole('button').first();

test.afterEach(async ({ page, mockApi }) => {
    await expect(page).toHaveURL(/#\/workflows$/);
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
    test(`${width}px ${theme}: catalog keeps columns, horizontal scroll, visible entries and focus order`, async ({ page, mockApi }, testInfo) => {
        const { main, table, rows, search } = await openCatalog(page, mockApi, width, theme);
        await expect(visibleFirst(rows)).toContainText(name(1));
        await expect(visibleFirst(rows)).toContainText('0 节点 / 0 连线');
        await expect(rows).toHaveCount(10);
        await expect(table).toHaveRole('grid');
        await expect(table.getByRole('columnheader')).toHaveText(['名称', '状态', '版本', '更新', '操作']);
        await expect(range(main, 1, 10, 26)).toBeVisible();
        await expect(main.getByText('每页条数：10', { exact: true })).toBeVisible();
        await expect(main.getByRole('tab', { selected: true })).toHaveAccessibleName('工作流列表');
        await expect(main.getByRole('tab')).toHaveCount(2);
        await expect(search).toBeVisible();
        await expect(main.getByRole('switch')).toBeChecked();
        for (const text of ['禁用', '校验未通过', 'v0', '—']) {
            await expect(rows.nth(1).getByText(text, { exact: true })).toBeVisible();
        }
        await expect(rows.nth(1).getByRole('button').first()).toContainText('图解析失败');
        for (const name of [/导入本地包$/, /新建工作流$/]) {
            await expect(main.getByRole('button', { name })).toBeDisabled();
        }
        const first = rows.first();
        const detail = first.getByRole('button', { name: '详情', exact: true });
        const exportEntry = first.getByRole('button', { name: '导出', exact: true });
        await expect(first.getByRole('button')).toHaveCount(5);
        for (const name of ['编辑', '删除']) await expect(first.getByRole('button', { name, exact: true })).toBeDisabled();
        await page.evaluate(() => document.fonts.ready);
        const geometry = await table.evaluate(table => {
            const viewport = table.closest('.cs-table-scroll');
            const text = table.tBodies[0].querySelector('.workflow-name-text');
            const first = table.tBodies[0].rows[0];
            const header = table.tHead.rows[0];
            const css = el => {
                const style = getComputedStyle(el);
                return [style.padding, style.fontSize, style.lineHeight, style.fontWeight, style.color, style.backgroundColor];
            };
            return {
                viewport: viewport.clientWidth, width: table.offsetWidth,
                columns: [...header.cells].map(cell => cell.offsetWidth),
                head: header.offsetHeight, row: first.offsetHeight,
                page: document.documentElement.scrollWidth,
                clipped: text.scrollWidth > text.clientWidth,
                headerStyle: css(header.cells[0]), bodyStyle: css(first.cells[0])
            };
        });
        console.log('workflow catalog geometry', width, JSON.stringify(geometry));
        expect(geometry.page).toBeLessThanOrEqual(width + 1);
        expect(geometry.clipped).toBe(true);
        const desktop = width === 1440;
        expect(geometry).toMatchObject({
            viewport: desktop ? 1118 : 324,
            width: desktop ? 1118 : 1027,
            columns: [desktop ? 463 : 372, 150, 80, 165, 260],
            head: 38, row: 76,
            headerStyle: ['8px 16px', '12px', '20px', '600', desktop ? 'rgb(115, 127, 147)' : 'rgb(146, 159, 181)', desktop ? 'rgb(255, 255, 255)' : 'rgb(26, 33, 46)'],
            bodyStyle: ['16px', '13px', '20px', '400', desktop ? 'rgb(25, 36, 56)' : 'rgb(232, 237, 246)', 'rgba(0, 0, 0, 0)']
        });
        if (width === 390) {
            const offsets = await table.evaluate(table => {
                const outer = table.closest('.cs-table-scroll');
                let viewport = table.parentElement;
                while (viewport !== outer && !(viewport.scrollWidth >= table.offsetWidth && /auto|scroll/.test(getComputedStyle(viewport).overflowX))) {
                    viewport = viewport.parentElement;
                }
                const initial = table.tHead.rows[0].cells[0].getBoundingClientRect().x;
                viewport.scrollLeft = viewport.scrollWidth;
                const travel = viewport.scrollLeft;
                const delta = initial - table.tHead.rows[0].cells[0].getBoundingClientRect().x;
                const end = table.tHead.rows[0].cells[4].getBoundingClientRect().right;
                const frameEnd = viewport.getBoundingClientRect().right;
                viewport.scrollLeft = 0;
                return { travel, delta, end: Math.round(end - frameEnd) };
            });
            console.log('workflow catalog scroll', width, JSON.stringify(offsets));
            expect(offsets.travel).toBeGreaterThan(650);
            expect(offsets.delta).toBeCloseTo(offsets.travel, 0);
            expect(Math.abs(offsets.end)).toBeLessThanOrEqual(1);
        }
        await main.locator('.cs-table-wrap').screenshot({ path: testInfo.outputPath('catalog-table.png') });
        const reads = mockApi.requests.length;
        await visibleFirst(rows).focus();
        await page.keyboard.press('Tab');
        await expect(detail).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(exportEntry).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(rows.nth(1).getByRole('button').first()).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(exportEntry).toBeFocused();
        expect(mockApi.requests).toHaveLength(reads);
    });
}

test('catalog filters locally, hides empty pagination and follows the existing refresh reset', async ({ page, mockApi }) => {
    const { main, rows, search, refresh } = await openCatalog(page, mockApi, 1440, 'light');
    await expect(range(main, 1, 10, 26)).toBeVisible();
    const next = main.getByRole('button', { name: paginationLabel('next'), exact: true });
    const reads = () => mockApi.calls('GET', catalog).length;
    const initial = reads();
    await next.press('Enter');
    await expect(range(main, 11, 20, 26)).toBeVisible();
    await expect(visibleFirst(rows)).toContainText(name(11));
    await search.fill('纸本馆藏');
    await expect(main.getByText('21 / 26', { exact: true })).toBeVisible();
    await expect(range(main, 1, 10, 21)).toBeVisible();
    await expect(visibleFirst(rows)).toContainText(name(1));
    console.log('workflow catalog after filter', await visibleFirst(rows).innerText());

    await search.fill('library-index-26');
    await expect(range(main, 1, 1, 1)).toBeVisible();
    await expect(visibleFirst(rows)).toContainText(name(26));
    await search.fill('馆藏查询无匹配');
    await expect(main.getByText('暂无工作流', { exact: true })).toBeVisible();
    await expect(next).toHaveCount(0);
    await expect(main.getByText('每页条数：10', { exact: true })).toHaveCount(0);

    await search.fill('');
    await expect(range(main, 1, 10, 26)).toBeVisible();
    await next.press('Enter');
    await expect(range(main, 11, 20, 26)).toBeVisible();
    await main.getByRole('switch').click();
    await expect(main.getByText('25 / 26', { exact: true })).toBeVisible();
    await expect(range(main, 1, 10, 25)).toBeVisible();
    console.log('workflow catalog after disabled filter', await visibleFirst(rows).innerText());
    await main.getByRole('switch').click();
    await expect(main.getByText('26 / 26', { exact: true })).toBeVisible();
    await expect(range(main, 1, 10, 26)).toBeVisible();
    await next.press('Enter');
    await expect(range(main, 11, 20, 26)).toBeVisible();
    expect(reads()).toBe(initial);
    let release;
    const delayed = new Promise(resolve => { release = resolve; });
    mockApi.respond('GET', catalog, async () => {
        await delayed;
        return { json: { workflows: records } };
    });
    try {
        await refresh.click();
        await expect.poll(reads).toBe(initial + 1);
        await expect(range(main, 11, 20, 26)).toBeVisible();
    } finally {
        release();
    }
    await expect(range(main, 1, 10, 26)).toBeVisible();
    await expect(visibleFirst(rows)).toContainText(name(1));
    console.log('workflow catalog after refresh', await visibleFirst(rows).innerText());

    await main.getByText('每页条数：10', { exact: true }).click();
    await page.getByRole('option', { name: /每页条数：20$/ }).click();
    await expect(range(main, 1, 20, 26)).toBeVisible();
    await next.press('Enter');
    await expect(range(main, 21, 26, 26)).toBeVisible();
    expect(reads()).toBe(initial + 1);
    await refresh.click();
    await expect.poll(reads).toBe(initial + 2);
    await expect(range(main, 1, 10, 26)).toBeVisible();
    await expect(main.getByText('每页条数：10', { exact: true })).toBeVisible();

    await main.getByText('每页条数：10', { exact: true }).click();
    await page.getByRole('option', { name: /每页条数：20$/ }).click();
    await expect(range(main, 1, 20, 26)).toBeVisible();
    await search.fill('纸本馆藏');
    await expect(range(main, 1, 10, 21)).toBeVisible();
    expect(reads()).toBe(initial + 2);
});

test('an empty catalog shows the existing message without pagination', { tag: '@mobile' }, async ({ page, mockApi }) => {
    const { main } = await openCatalog(page, mockApi, 390, 'dark', []);
    const empty = main.getByText('暂无工作流', { exact: true });
    await expect(empty).toBeVisible();
    const fits = await empty.evaluate(el => {
        const viewport = el.closest('.cs-table-scroll').getBoundingClientRect();
        const text = el.getBoundingClientRect();
        return text.left >= viewport.left && text.right <= viewport.right;
    });
    console.log('workflow catalog empty text fits viewport', fits);
    expect(fits).toBe(true);
    await expect(main.getByRole('button', { name: paginationLabel('next'), exact: true })).toHaveCount(0);
    await expect(main.getByText('每页条数：10', { exact: true })).toHaveCount(0);
});
