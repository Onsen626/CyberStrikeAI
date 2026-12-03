import { expect, label, test, visit } from './fixtures.mjs';

const logPath = '/api/hitl/logs';
const allowed = new Set([logPath, '/api/auth/validate', '/api/notifications/summary']);
const title = number => '图书馆登记 ' + String(number).padStart(2, '0');
const logs = Array.from({ length: 67 }, (_, index) => ({
    id: `book-log-${index + 1}`,
    toolName: title(index + 1),
    conversationId: `catalog-entry-${index + 1}`,
    decision: index % 2 ? 'reject' : 'approve',
    decidedBy: 'human',
    comment: index === 1 ? '复核这份虚构馆藏的纸本版次。'.repeat(8) : '虚构馆藏记录',
    createdAt: '2026-11-01T08:00:00Z'
}));
const query = (page, pageSize, q) => ({ page: String(page), pageSize: String(pageSize), ...(q && { q }) });

test.use({ appPermissions: ['auth:self', 'hitl:read'], reducedMotion: 'reduce' });

function layout(grid) {
    return grid.evaluate(table => {
        const scrollers = [];
        for (let el = table.parentElement; el && !el.matches('.cs-table-wrap'); el = el.parentElement) {
            if (getComputedStyle(el).overflowX.match(/auto|scroll/)) scrollers.push(el);
        }
        for (const el of scrollers) el.scrollLeft = 0;
        const head = table.tHead.rows[0];
        const first = table.tBodies[0].rows[0];
        const cellX = row => [...row.cells].map(cell => Math.round(cell.getBoundingClientRect().x));
        const headBefore = cellX(head), rowBefore = cellX(first);
        const scroller = scrollers.find(el => el.scrollWidth > el.clientWidth);
        if (scroller) scroller.scrollLeft = 300;
        const scroll = scroller?.scrollLeft || 0;
        const delta = (row, before) => cellX(row).map((x, i) => x - before[i]);
        const result = {
            tableWidth: table.offsetWidth,
            visibleWidth: table.closest('.cs-table-scroll').clientWidth,
            documentWidth: document.documentElement.scrollWidth,
            columns: [...first.cells].map(cell => cell.offsetWidth),
            heights: [head.offsetHeight, first.offsetHeight, table.tBodies[0].rows[1].offsetHeight],
            headShift: delta(head, headBefore), bodyShift: delta(first, rowBefore), scroll
        };
        if (scroller) scroller.scrollLeft = 0;
        return result;
    });
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: approval log grid, record ranges, page size and local selection`, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (allowed.has(pathname) || !/^\/api(?:\/|$)/.test(pathname))) return route.fallback();
            mockApi.unexpected.push(`Unexpected approval log table request: ${request.method()} ${pathname}`);
            return route.abort();
        });
        mockApi.respond('GET', logPath, (_entry, url) => {
            const page = Number(url.searchParams.get('page'));
            const pageSize = Number(url.searchParams.get('pageSize'));
            const term = url.searchParams.get('q') || '';
            const records = logs.filter(row => row.toolName.includes(term));
            return { json: { items: records.slice((page - 1) * pageSize, page * pageSize),
                page, pageSize, total: records.length, retentionDays: 30 } };
        });
        const main = await visit(page, 'hitl?tab=logs');
        const panel = main.locator('.hitl-logs-panel');
        const grid = panel.getByRole('grid');
        const rows = grid.locator('tbody').getByRole('row');
        const details = grid.getByRole('button', { name: label('common.view'), exact: true });
        const header = grid.locator('thead').getByRole('checkbox');
        const check = index => rows.nth(index).getByRole('checkbox');
        const batch = panel.getByRole('button', { name: /^批量删除/ });
        const group = panel.locator('.semi-table-pagination-outer, .cs-fluid-table-pagination');
        const size = group.getByRole('combobox');
        const requests = () => mockApi.calls('GET', logPath).map(call => Object.fromEntries(new URLSearchParams(call.query)));
        const range = (first, last) => panel.getByText(`显示第 ${first} 条-第 ${last} 条，共 67 条`, { exact: true });
        const activeFirst = async (number, count, page, size, first, last) => {
            await expect.poll(() => requests().at(-1)).toEqual(query(page, size));
            await expect(details).toHaveCount(count);
            await expect(rows.first()).toContainText(title(number));
            await expect(range(first, last)).toBeVisible();
        };
        const observations = {};
        const selectPage = number => panel.getByRole('button', { name: 'Page ' + number, exact: true }).click();
        const selectSize = async (current, next) => {
            await expect(size).toHaveText('每页条数：' + current);
            await size.click();
            const options = page.getByRole('option');
            await expect(options).toHaveText(['每页条数：20', '每页条数：50', '每页条数：100']);
            await options.filter({ hasText: '每页条数：' + next }).click();
            await expect(page.getByRole('listbox')).toBeHidden();
            await expect(size).toHaveText('每页条数：' + next);
        };

        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await activeFirst(1, 20, 1, 20, 1, 20);
        await expect(panel.getByText('总页数：4', { exact: true })).toBeVisible();
        await expect(grid.getByRole('columnheader')).toHaveText(['', '工具', '会话', '决策', '审批方', '备注', '时间', '操作']);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        observations.layout = await layout(grid);
        expect(observations.layout.documentWidth).toBeLessThanOrEqual(width);
        expect(observations.layout.tableWidth).toBe(1280);
        expect(observations.layout.scroll).toBeGreaterThan(0);
        expect.soft(observations.layout.columns).toEqual([48, 220, 200, 100, 140, 302, 180, 90]);
        expect(observations.layout.headShift).toEqual(Array(8).fill(-observations.layout.scroll));
        expect(observations.layout.bodyShift).toEqual(observations.layout.headShift);
        observations.pager = await group.evaluate(el => {
            const origin = el.closest('.cs-table-wrap').getBoundingClientRect();
            const b = el.getBoundingClientRect();
            return [Math.round(b.x - origin.x), Math.round(b.width), Math.round(b.height)];
        });
        observations.checkbox = { header: await header.ariaSnapshot(), row: await check(0).ariaSnapshot() };
        observations.size = await size.ariaSnapshot();
        await expect(batch).toBeDisabled();
        await expect(panel.getByRole('button', { name: label('hitl.clearAll'), exact: true })).toBeDisabled();
        await expect(header).not.toBeChecked();
        const selectBefore = requests().length;
        await check(0).press('Space');
        await expect(check(0)).toBeChecked();
        await expect(batch).toHaveText('批量删除（1）');
        observations.partial = await header.evaluate(el => ({
            checked: el.getAttribute('aria-checked'), nativeMixed: Boolean(el.indeterminate),
            visualMixed: Boolean(el.closest('.semi-checkbox-indeterminate, [data-indeterminate]'))
        }));
        expect(observations.partial.visualMixed).toBe(true);
        expect(requests()).toHaveLength(selectBefore);

        await selectPage(2);
        await activeFirst(21, 20, 2, 20, 21, 40);
        await expect(header).not.toBeChecked();
        await expect(check(0)).not.toBeChecked();
        await expect(batch).toHaveText('批量删除（1）');
        const secondPageBefore = requests().length;
        await header.press('Space');
        await expect(header).toBeChecked();
        await expect(batch).toHaveText('批量删除（21）');
        await header.press('Space');
        await expect(header).not.toBeChecked();
        await expect(batch).toHaveText('批量删除（1）');
        expect(requests()).toHaveLength(secondPageBefore);

        await selectPage(1);
        await activeFirst(1, 20, 1, 20, 1, 20);
        await expect(check(0)).toBeChecked();
        const focusBefore = requests().length;
        await check(0).focus();
        await page.keyboard.press('Tab');
        await expect(details.first()).toBeFocused();
        observations.detail = await details.first().ariaSnapshot();
        expect(requests()).toHaveLength(focusBefore);

        await selectPage(4);
        await activeFirst(61, 7, 4, 20, 61, 67);
        const sizeBefore = requests().length;
        await selectSize(20, 50);
        await expect.poll(() => requests().at(-1)?.pageSize).toBe('50');
        observations.sizeChange = requests().slice(sizeBefore);
        // Semi keeps record 61 in view by moving to page 2. A soft check leaves
        // the rest of the probe available when testing a replacement.
        expect.soft(observations.sizeChange).toEqual([query(2, 50)]);
        observations.sizeRange = await group.locator('.semi-table-pagination-info, .cs-pager-range').textContent();
        expect.soft(observations.sizeRange).toBe('显示第 51 条-第 67 条，共 67 条');
        if (requests().at(-1).page !== '2') await selectPage(2);
        await activeFirst(51, 17, 2, 50, 51, 67);
        await expect(batch).toHaveText('批量删除（1）');
        await selectSize(50, 100);
        await activeFirst(1, 67, 1, 100, 1, 67);
        await expect(check(0)).toBeChecked();
        await expect(batch).toHaveText('批量删除（1）');
        await expect(batch).toBeDisabled();

        await panel.getByPlaceholder(label('hitl.searchPlaceholder'), { exact: true }).fill('没有对应馆藏');
        await expect.poll(() => requests().at(-1)).toEqual(query(1, 100, '没有对应馆藏'));
        await expect(panel.getByText(label('hitl.logsEmpty'), { exact: true })).toBeVisible();
        await expect(details).toHaveCount(0);
        await expect(size).toHaveCount(0);
        await expect(panel.getByRole('button', { name: 'Next', exact: true })).toHaveCount(0);
        observations.empty = { size: await size.count(), next: await panel.getByRole('button', { name: 'Next', exact: true }).count() };
        observations.requests = requests();
        expect(mockApi.writes()).toEqual([]);
        await expect(page).toHaveURL(/#\/hitl\?tab=logs$/);
        await info.attach('log-table-observations', { body: JSON.stringify(observations), contentType: 'application/json' });
    });
}
