import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

const queuePath = '/api/batch-tasks';
const livePath = '/api/agent-loop/tasks';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', queuePath, livePath]);
const date = '2026-05-02T08:00:00Z';
const queues = Array.from({ length: 15 }, (_, i) => ({
    id: 'book-queue-' + (i + 1), title: '馆藏盘点 ' + (i + 1), status: 'paused',
    scheduleMode: 'manual', agentMode: 'single', createdAt: date, tasks: []
}));
const tasks = Array.from({ length: 14 }, (_, i) => ({
    runId: 'catalog-check-' + (i + 1), title: '书目校对 ' + (i + 1),
    status: 'running', startedAt: date
}));

test.use({ appPermissions: ['auth:self', 'tasks:read'] });

async function open(page, mockApi, width, theme, query) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.clock.install({ time: new Date('2026-12-03T20:00:00Z') });
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', queuePath, (_, url) => {
        const pageNumber = Number(url.searchParams.get('page'));
        const limit = Number(url.searchParams.get('limit'));
        const keyword = url.searchParams.get('keyword') || '';
        const filtered = queues.filter(row => row.title.includes(keyword));
        return { json: { queues: filtered.slice((pageNumber - 1) * limit, pageNumber * limit), total: filtered.length } };
    });
    mockApi.respond('GET', livePath, { json: { tasks } });
    const main = await visit(page, 'tasks?' + query);
    const tabs = main.getByRole('tablist');
    return {
        main, tabs,
        queue: tabs.getByRole('tab', { name: '批量任务队列', exact: true }),
        live: tabs.getByRole('tab', { name: '执行中任务', exact: true }),
        search: main.getByPlaceholder(label('batchImportModal.queueTitlePlaceholder'), { exact: true }),
        range: (first, last, total) => main.getByText(`显示第 ${first} 条-第 ${last} 条，共 ${total} 条`, { exact: true }),
        listReads: () => mockApi.calls('GET', queuePath).length,
        liveReads: () => mockApi.calls('GET', livePath).length
    };
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`task tabs at ${width}px keep manual selection, pagination and reads`, async ({ page, mockApi }, testInfo) => {
        const { main, tabs, queue, live, search, range, listReads, liveReads } =
            await open(page, mockApi, width, theme, 'fixture=books');
        await expect(tabs.getByRole('tab')).toHaveCount(2);
        await expect(queue).toHaveAttribute('aria-selected', 'true');
        await expect(live).toHaveAttribute('aria-selected', 'false');
        await expect(range(1, 10, 15)).toBeVisible();
        await expect(main.getByRole('button', { name: /新建任务$/ })).toBeDisabled();
        expect(liveReads()).toBe(0);
        await page.evaluate(() => document.fonts.ready);
        await page.mouse.move(0, 0);
        const geometry = await tabs.evaluate(el => ({
            list: Math.round(el.getBoundingClientRect().height),
            tabs: [...el.querySelectorAll('[role="tab"]')].map(tab => {
                const box = tab.getBoundingClientRect();
                return [Math.round(box.width), Math.round(box.height)];
            }),
            sectionGap: Math.round(el.closest('.task-page').querySelector('.cs-section-card').getBoundingClientRect().top
                - el.getBoundingClientRect().bottom)
        }));
        console.log('Task tabs geometry', width, JSON.stringify(geometry));
        expect(geometry).toEqual({ list: 53, tabs: [[88, 52], [78, 52]], sectionGap: 22 });
        await tabs.screenshot({ path: testInfo.outputPath('tablist.png'), animations: 'disabled' });
        await search.fill('馆藏');
        const lastPageRead = () => Object.fromEntries(new URLSearchParams(mockApi.calls('GET', queuePath).at(-1).query));
        await expect.poll(lastPageRead).toEqual({ keyword: '馆藏', limit: '10', page: '1' });
        const next = main.getByRole('button', { name: paginationLabel('next'), exact: true });
        await next.press('Enter');
        await expect(range(11, 15, 15)).toBeVisible();
        await expect.poll(lastPageRead).toEqual({ keyword: '馆藏', limit: '10', page: '2' });
        const before = listReads();

        await queue.focus();
        await page.keyboard.press('ArrowRight');
        await expect(live).toBeFocused();
        await expect(live).toHaveCSS('outline-width', '2px');
        await expect(queue).toHaveAttribute('aria-selected', 'true');
        await expect(page).toHaveURL(/#\/tasks\?fixture=books$/);
        await tabs.screenshot({ path: testInfo.outputPath('tablist-focused.png'), animations: 'disabled' });
        await page.keyboard.press('Tab');
        await expect(search).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(queue).toBeFocused();
        await page.keyboard.press('End');
        await expect(live).toBeFocused();
        await page.keyboard.press('Home');
        await expect(queue).toBeFocused();
        await page.keyboard.press('ArrowLeft');
        await expect(live).toBeFocused();
        expect([listReads(), liveReads()]).toEqual([before, 0]);
        await page.keyboard.press('Enter');

        await expect(page).toHaveURL(/#\/tasks\?fixture=books&tab=live$/);
        await expect(live).toHaveAttribute('aria-selected', 'true');
        await expect(live).toBeFocused();
        await expect(range(1, 10, 14)).toBeVisible();
        await expect(search).toHaveCount(0);
        await expect(main.getByRole('grid')).toHaveCount(1);
        await expect(main.getByRole('button', { name: '查看对话', exact: true }).first()).toBeDisabled();
        await page.keyboard.press('Tab');
        await expect(main.getByRole('button', { name: 'refresh 刷新', exact: true }).last()).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(live).toBeFocused();
        const entered = liveReads();
        expect(entered).toBeGreaterThan(0);
        expect(listReads()).toBe(before);
        await next.press('Enter');
        await expect(range(11, 14, 14)).toBeVisible();
        await page.clock.fastForward(6000);
        await expect.poll(liveReads).toBe(entered + 1);
        await expect(range(1, 10, 14)).toBeVisible();

        await live.focus();
        await page.keyboard.press('Home');
        await expect(queue).toBeFocused();
        await page.keyboard.press('Space');
        await expect(page).toHaveURL(/#\/tasks\?fixture=books&tab=queues$/);
        await expect(queue).toHaveAttribute('aria-selected', 'true');
        await expect(range(11, 15, 15)).toBeVisible();
        await expect(search).toHaveValue('馆藏');
        await page.clock.fastForward(6000);
        expect([listReads(), liveReads()]).toEqual([before, entered + 1]);

        await page.goBack();
        await expect(live).toHaveAttribute('aria-selected', 'true');
        await expect(range(1, 10, 14)).toBeVisible();
        expect(liveReads()).toBe(entered * 2 + 1);
        await page.goForward();
        await expect(queue).toHaveAttribute('aria-selected', 'true');
        await expect(range(11, 15, 15)).toBeVisible();
        expect([listReads(), liveReads()]).toEqual([before, entered * 2 + 1]);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
        expect(mockApi.calls('GET', livePath).map(call => call.query)).toEqual(Array(entered * 2 + 1).fill(''));
    });
}

test('the direct live link associates its selected tab with the records it displays', async ({ page, mockApi }) => {
    const { main, live, queue, range } = await open(page, mockApi, 1440, 'light', 'tab=live&fixture=books');
    await expect(live).toHaveAttribute('aria-selected', 'true');
    await expect(range(1, 10, 14)).toBeVisible();
    const panel = main.getByRole('tabpanel', { name: '执行中任务', exact: true });
    await expect(panel.getByRole('grid')).toBeVisible({ timeout: 1500 });
    expect(await panel.getAttribute('id')).toBe(await live.getAttribute('aria-controls'));
    await queue.click();
    await expect(page).toHaveURL(/#\/tasks\?tab=queues&fixture=books$/);
    await expect(main.getByRole('tabpanel', { name: '批量任务队列', exact: true }).getByRole('grid')).toBeVisible();
    await expect(panel).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
});

test('an unrecognized tab keeps unrelated query parameters and opens queues', async ({ page, mockApi }) => {
    const { queue, range, liveReads } = await open(page, mockApi, 1440, 'light', 'tab=books&fixture=books');
    await expect(page).toHaveURL(/#\/tasks\?tab=queues&fixture=books$/);
    await expect(queue).toHaveAttribute('aria-selected', 'true');
    await expect(range(1, 10, 15)).toBeVisible();
    expect(liveReads()).toBe(0);
    expect(mockApi.writes()).toEqual([]);
});
