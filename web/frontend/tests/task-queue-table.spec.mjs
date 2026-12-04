import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

const endpoint = '/api/batch-tasks';
const permitted = new Set(['/api/auth/validate', '/api/notifications/summary', endpoint]);
const title = n => '馆藏盘点 ' + String(n).padStart(2, '0');
const records = Array.from({ length: 27 }, (_, i) => ({
    id: 'catalog-queue-' + (i + 1), title: title(i + 1),
    status: i === 10 ? 'catalog_review' : 'paused',
    scheduleMode: 'manual', agentMode: 'single', createdAt: '2026-05-02T08:00:00Z',
    tasks: [{ status: 'completed' }, { status: 'pending' }],
}));

test.use({ appPermissions: ['auth:self', 'tasks:read'] });

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`read-only queues keep ranges, columns and query parameters at ${width}px`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/api/**', route => {
            const request = route.request();
            const path = new URL(request.url()).pathname;
            if (request.method() === 'GET' && permitted.has(path)) return route.fallback();
            mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', endpoint, (_, url) => {
            const pageNumber = Number(url.searchParams.get('page'));
            const limit = Number(url.searchParams.get('limit'));
            const keyword = url.searchParams.get('keyword') || '';
            const filtered = records.filter(row => row.title.includes(keyword));
            return { json: { queues: filtered.slice((pageNumber - 1) * limit, pageNumber * limit), total: filtered.length } };
        });
        const main = await visit(page, 'tasks?tab=queues');
        const table = main.locator('.cs-table-scroll table');
        const actions = table.getByRole('button', { name: '详情', exact: true });
        const row = n => table.getByRole('row').filter({ hasText: title(n) });
        const last = () => mockApi.calls('GET', endpoint)
            .map(({ query }) => Object.fromEntries(new URLSearchParams(query)))
            .filter(query => query.limit !== '100').at(-1);
        await expect(actions).toHaveCount(10);
        await expect(table).toHaveRole('grid');
        await expect(row(1).getByText('50%（1/2）', { exact: true })).toBeVisible();
        await expect(row(1).getByText('已暂停', { exact: true })).toBeVisible();
        await expect(main.getByText('共 27 个任务', { exact: true })).toBeVisible();
        await expect.soft(main.getByText('显示第 1 条-第 10 条，共 27 条', { exact: true })).toBeVisible({ timeout: 900 });
        const geometry = await table.evaluate(el => ({
            view: el.closest('.cs-table-scroll').clientWidth, width: el.offsetWidth,
            cols: [...el.tHead.rows[0].cells].map(cell => cell.offsetWidth),
            head: el.tHead.rows[0].offsetHeight, row: el.tBodies[0].rows[0].offsetHeight,
            page: document.documentElement.scrollWidth,
        }));
        console.log('Queue geometry', width, JSON.stringify(geometry));
        expect(geometry.page).toBeLessThanOrEqual(width + 1);
        // The title column is intrinsic; the font can move its rounded width by one pixel.
        expect.soft(Math.abs(geometry.width - 1153)).toBeLessThanOrEqual(1);
        expect.soft(Math.abs(geometry.cols[0] - 105)).toBeLessThanOrEqual(1);
        expect.soft(geometry.cols.slice(1)).toEqual([170, 190, 150, 128, 160, 250]);
        expect.soft(geometry.head).toBe(38);
        expect.soft(geometry.row).toBe(83);

        for (const name of ['开始执行', '重试', '删除'])
            await expect(row(1).getByRole('button', { name, exact: true })).toBeDisabled();
        await row(1).getByRole('button', { name: title(1), exact: true }).focus();
        await page.keyboard.press('Tab');
        await expect(actions.first()).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(row(2).getByRole('button', { name: title(2), exact: true })).toBeFocused();

        await main.getByRole('button', { name: paginationLabel('next'), exact: true }).press('Enter');
        await expect.poll(last).toEqual({ limit: '10', page: '2' });
        await expect(row(11).getByText('catalog_review', { exact: true })).toBeVisible();
        await expect.soft(main.getByText('显示第 11 条-第 20 条，共 27 条', { exact: true })).toBeVisible({ timeout: 900 });
        await main.getByRole('button', { name: paginationLabel('next'), exact: true }).press('Enter');
        await expect.poll(last).toEqual({ limit: '10', page: '3' });
        await expect(row(21)).toBeVisible();
        const size = main.getByRole('combobox').filter({ hasText: '每页条数：10' });
        await size.press('Enter');
        await page.getByRole('option', { name: /每页条数：20$/ }).click();
        await expect.poll(last, { timeout: 2500 }).toEqual({ limit: '20', page: '2' });
        await expect(actions).toHaveCount(7);
        await expect(row(21)).toBeVisible();

        const search = main.getByRole('textbox', {
            name: label('batchImportModal.queueTitlePlaceholder', '请输入任务标题（可选，用于标识和筛选）'), exact: true
        });
        await search.fill('不存在的书目');
        await expect.poll(last).toEqual({ limit: '20', page: '1', keyword: '不存在的书目' });
        await expect(main.getByText('当前没有符合条件的任务', { exact: true })).toBeVisible();
        await expect.soft(main.getByRole('button', { name: paginationLabel('next'), exact: true })).toHaveCount(0, { timeout: 900 });
        await expect(page).toHaveURL(/#\/tasks\?tab=queues$/);
        expect(mockApi.writes()).toEqual([]);
    });
}
