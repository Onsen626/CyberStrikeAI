import { expect, label, test, visit } from './fixtures.mjs';

const list = '/api/monitor', stats = list + '/stats', timeline = list + '/calls-timeline';
const allowed = new Set([list, stats, timeline, '/api/auth/validate', '/api/notifications/summary']);
const rank = [
    [{ toolName: '河畔馆藏编目', totalCalls: 20, successCalls: 12, failedCalls: 3, blockedCalls: 4 }, ['20', '12', '3', '4', '75.0%']],
    [{ toolName: '附录索引核对', totalCalls: 0, successCalls: 0, failedCalls: 0, blockedCalls: 0 }, ['0', '0', '0', '0', '—']],
    [{ toolName: '手稿目录整理', totalCalls: null, failedCalls: null }, ['0', '0', '0', '0', '—']],
    [{ toolName: '馆藏校订资料', totalCalls: 7, successCalls: 0, failedCalls: 0, blockedCalls: 7 }, ['7', '0', '0', '7', '—']],
    [{ toolName: '书目批次比对', totalCalls: 5, successCalls: 0, failedCalls: 5, blockedCalls: 0 }, ['5', '0', '5', '0', '0.0%']]
];

test.use({ appPermissions: ['auth:self', 'mcp:read', 'monitor:read'], reducedMotion: 'reduce' });

async function open(page, mockApi, width, theme, empty) {
    await page.clock.install();
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.route('**/*', route => {
        const request = route.request(), { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
        mockApi.unexpected.push(`Unexpected request in monitor rank display test: ${request.method()} ${pathname}`);
        return route.abort();
    });
    const summary = empty ? null : { totalCalls: 32, successCalls: 12, failedCalls: 8, blockedCalls: 11, runningCalls: 0, toolCount: rank.length };
    mockApi.respond('GET', list, { json: { executions: [], total: 0, summary } });
    mockApi.respond('GET', stats, { json: { summary, topTools: empty ? [] : rank.map(([row]) => row) } });
    mockApi.respond('GET', timeline, { json: { points: [], summary: { totalCalls: summary?.totalCalls || 0, peak: 0 } } });
    const main = await visit(page, 'mcp-monitor');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const table = main.getByRole('table', { name: label('mcpMonitor.toolStatsTitle'), exact: true });
    await expect(table).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 400));
    return { main, table };
}

async function record(info, mockApi, page, data) {
    await info.attach('rank-display-layout', { body: JSON.stringify(data), contentType: 'application/json' });
    for (const [path, query] of [[list, '?page=1&page_size=20'], [stats, '?top=12'], [timeline, '?range=7d']]) {
        expect([...new Set(mockApi.calls('GET', path).map(call => call.query))]).toEqual([query]);
    }
    expect(mockApi.writes()).toEqual([]);
    await expect(page).toHaveURL(/#\/mcp-monitor$/);
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: rank numbers, blocked badge and null rates retain their presentation`, async ({ page, mockApi }, info) => {
        const { main, table } = await open(page, mockApi, width, theme, false);
        const rows = table.locator('tbody').getByRole('row');
        await expect(rows).toHaveCount(rank.length);
        const layouts = [];
        for (const [index, [fixture, expected]] of rank.entries()) {
            const row = rows.nth(index);
            await expect(row.getByRole('button', { name: fixture.toolName, exact: true })).toBeVisible();
            const cells = row.getByRole('cell');
            for (const [i, text] of expected.entries()) await expect(cells.nth(i + 1)).toHaveText(text);
            await expect(cells.nth(4).locator('.semi-tag, .mcp-monitor-rank-badge')).toHaveCount(fixture.blockedCalls > 0 ? 1 : 0);
            for (const i of [1, 2, 3, 4, 5]) {
                await expect(cells.nth(i).locator('[tabindex], [role="button"], [role="status"], [aria-live], [title]')).toHaveCount(0);
            }
            const data = await row.evaluate(el => {
                const probe = document.createElement('span');
                const root = el.closest('table');
                probe.style.color = 'var(--semi-color-danger)';
                probe.style.backgroundColor = 'rgba(var(--semi-orange-5), 0.15)';
                el.cells[1].append(probe);
                const expected = {
                    danger: getComputedStyle(probe).color,
                    blockedFill: getComputedStyle(probe).backgroundColor
                };
                probe.style.color = 'rgba(var(--semi-orange-8), 1)';
                expected.blockedText = getComputedStyle(probe).color;
                probe.remove();
                const origin = root.getBoundingClientRect();
                const round = n => Math.round(n * 10) / 10;
                const box = ({ x, y, width, height }) => [x-origin.x, y-origin.y, width, height].map(round);
                return {
                    expected,
                    cells: [...el.cells].slice(1).map(cell => {
                        const node = cell.querySelector('.semi-tag, .mcp-monitor-rank-badge, .mcp-monitor-danger') || cell;
                        const css = getComputedStyle(node);
                        const range = document.createRange();
                        range.selectNodeContents(node);
                        return {
                            label: cell.textContent.trim(), color: css.color, fill: css.backgroundColor,
                            font: [css.fontSize, css.lineHeight, css.fontWeight],
                            cell: box(cell.getBoundingClientRect()),
                            text: box(range.getBoundingClientRect()),
                            badge: node.matches('.semi-tag, .mcp-monitor-rank-badge') ?
                                [box(node.getBoundingClientRect()), css.borderRadius] : null
                        };
                    })
                };
            });
            for (const [i, cell] of data.cells.entries()) {
                if (i === 3 && fixture.blockedCalls > 0) {
                    expect(cell.font).toEqual(['12px', '16px', '400']);
                    expect(cell.badge[0][3]).toBe(20);
                    expect(cell.color).toBe(data.expected.blockedText);
                    expect(cell.fill).toBe(data.expected.blockedFill);
                } else {
                    expect(cell.font).toEqual(['12px', '18px', '400']);
                    expect(cell.badge).toBeNull();
                    expect(cell.color).toBe(i === 2 && fixture.failedCalls > 0 ? data.expected.danger : data.cells[0].color);
                }
            }
            layouts.push(data);
        }
        const firstBadge = rows.first().getByRole('cell').nth(4).locator('.semi-tag, .mcp-monitor-rank-badge');
        await info.attach('rank-badge', { body: await firstBadge.screenshot(), contentType: 'image/png' });
        const average = main.locator('.cs-stat-card-static').filter({ hasText: '平均耗时' });
        await expect(average.locator('.cs-stat-value')).toHaveText('—');
        await record(info, mockApi, page, layouts);
    });

    test(`${width}px ${theme}: absent ranking keeps the existing empty state`, async ({ page, mockApi }, info) => {
        const { table } = await open(page, mockApi, width, theme, true);
        const empty = table.locator('[data-slot="table-empty"]');
        const title = empty.getByText(label('mcpMonitor.noStatsData'), { exact: true });
        await expect(title).toBeVisible();
        await expect(table.locator('.semi-tag, .mcp-monitor-rank-badge')).toHaveCount(0);
        const layout = await title.evaluate(el => {
            const rect = el.getBoundingClientRect();
            const css = getComputedStyle(el);
            return { value: el.textContent.trim(), size: [rect.width, rect.height], style: [css.color, css.fontSize, css.lineHeight] };
        });
        await record(info, mockApi, page, layout);
    });
}
