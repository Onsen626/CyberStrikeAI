import { expect, label, test, visit } from './fixtures.mjs';

const list = '/api/monitor', stats = list + '/stats', timeline = list + '/calls-timeline';
const allowed = new Set([list, stats, timeline, '/api/auth/validate', '/api/notifications/summary']);
const archive = [
    ['completed', '已完成', 'green'], ['running', '执行中', 'blue'], ['queued', '排队中', 'amber'],
    ['failed', '失败', 'red'], ['blocked', '已拦截', 'orange'], ['hard_timeout', '执行超时', 'red'],
    ['cancelled', '已终止', 'grey'], ['orphaned', '孤儿任务', 'grey'], ['pending', '等待中', 'grey'],
    [' COMPLETED ', '已完成', 'green'], ['catalog_revision_pending', 'catalog_revision_pending', 'grey'], ['', '—', 'grey']
];
const records = archive.map(([status], index) => ({
    id: `library-note-${index + 1}`,
    toolName: `河畔馆藏校订 ${index + 1}`,
    startTime: index === archive.length - 1 ? null : new Date(Date.UTC(2026, 10, 1, 8, index)).toISOString(),
    status
}));
const summary = { totalCalls: records.length, successCalls: 1, failedCalls: 1, runningCalls: 1, toolCount: 0 };

test.use({ appPermissions: ['auth:self', 'mcp:read', 'monitor:read'], reducedMotion: 'reduce' });

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: library state labels and adjacent dates are read-only`, async ({ page, mockApi }, info) => {
        await page.clock.install();
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
            mockApi.unexpected.push(`Unexpected request in monitor status label test: ${request.method()} ${pathname}`);
            return route.abort();
        });
        mockApi.respond('GET', list, { json: { executions: records, total: records.length, summary } });
        mockApi.respond('GET', stats, { json: { summary, topTools: [] } });
        mockApi.respond('GET', timeline, { json: { points: [], summary: { totalCalls: records.length, peak: 0 } } });
        const main = await visit(page, 'mcp-monitor');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const table = main.getByRole('grid').filter({
            has: page.getByRole('columnheader', { name: label('mcpMonitor.columnStatus'), exact: true })
        });
        const column = key => table.getByRole('columnheader', { name: label('mcpMonitor.' + key), exact: true })
            .evaluate(el => el.cellIndex);
        const [statusIndex, timeIndex] = await Promise.all([column('columnStatus'), column('columnStartTime')]);
        expect(timeIndex).toBe(statusIndex + 1);
        await expect(table.getByRole('row')).toHaveCount(records.length + 1);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 400));
        const observations = [];
        for (const [index, [, text, tone]] of archive.entries()) {
            const row = table.locator('tbody').getByRole('row').nth(index);
            await expect(row).toContainText(records[index].toolName);
            const statusCell = row.getByRole('gridcell').nth(statusIndex);
            const badge = statusCell.locator('.semi-tag, .mcp-monitor-list-badge');
            const time = row.getByRole('gridcell').nth(timeIndex);
            await expect(badge).toHaveText(text);
            const expectedTime = await page.evaluate(stamp => stamp
                ? new Date(stamp).toLocaleString('zh-CN', { hour12: false }) : '—', records[index].startTime);
            await expect(time).toHaveText(expectedTime);
            await expect(statusCell.getByRole('button')).toHaveCount(0);
            await expect(statusCell.getByRole('status')).toHaveCount(0);
            await expect(statusCell.locator('[title], [tabindex], [aria-live], [aria-describedby]')).toHaveCount(0);
            const sample = await badge.evaluate((el, { tone, timeIndex }) => {
                const colorProbe = document.createElement('span');
                colorProbe.style.color = `rgba(var(--semi-${tone}-8), 1)`;
                colorProbe.style.backgroundColor = `rgba(var(--semi-${tone}-5), 0.15)`;
                el.after(colorProbe);
                const probeStyle = getComputedStyle(colorProbe);
                const expected = [probeStyle.color, probeStyle.backgroundColor];
                colorProbe.remove();
                const css = getComputedStyle(el);
                const row = el.closest('tr');
                const rowBox = row.getBoundingClientRect();
                const cellBox = el.closest('td').getBoundingClientRect();
                const rel = (node, origin) => {
                    const b = node.getBoundingClientRect();
                    return [b.x - origin.x, b.y - origin.y, b.width, b.height].map(n => Math.round(n * 10) / 10);
                };
                return {
                    expected, colors: [css.color, css.backgroundColor],
                    font: [css.fontSize, css.lineHeight, css.fontWeight],
                    borderRadius: css.borderRadius,
                    box: rel(el, cellBox), statusCell: rel(el.closest('td'), rowBox), timeCell: rel(row.cells[timeIndex], rowBox),
                    metadata: [el.getAttribute('aria-label'), el.getAttribute('role'), el.getAttribute('title'), el.tabIndex]
                };
            }, { tone, timeIndex });
            expect(sample.colors).toEqual(sample.expected);
            expect(sample.font).toEqual(['12px', '16px', '400']);
            expect(sample.box[3]).toBe(20);
            expect(sample.metadata).toEqual([`Tag: ${text}`, null, null, -1]);
            const accessibility = await statusCell.ariaSnapshot();
            expect(accessibility).toContain(`Tag: ${text}`);
            observations.push({ text, time: expectedTime, accessibility, ...sample });
        }
        const tableScroll = await table.evaluate(el => {
            const scroller = el.closest('.cs-table-scroll');
            return [scroller.clientWidth, scroller.scrollWidth, getComputedStyle(scroller).overflowX,
                document.documentElement.clientWidth, document.documentElement.scrollWidth];
        });
        if (width === 390) {
            await table.locator('tbody').getByRole('row').first().getByRole('gridcell').nth(timeIndex).scrollIntoViewIfNeeded();
        }
        const before = mockApi.requests.filter(req => req.path === list).length;
        const firstBadge = table.locator('tbody').getByRole('row').first().locator('.semi-tag, .mcp-monitor-list-badge');
        await firstBadge.hover();
        await page.clock.runFor(700);
        await expect(main.getByRole('tooltip')).toHaveCount(0);
        expect(mockApi.requests.filter(req => req.path === list)).toHaveLength(before);
        await info.attach('list-status-layout', { body: JSON.stringify({ observations, tableScroll }), contentType: 'application/json' });
        await info.attach('list-status-sample', { body: await firstBadge.screenshot(), contentType: 'image/png' });
        expect(mockApi.writes()).toEqual([]);
        expect([...new Set(mockApi.calls('GET', list).map(call => call.query))]).toEqual(['?page=1&page_size=20']);
        await expect(page).toHaveURL(/#\/mcp-monitor$/);
    });
}
