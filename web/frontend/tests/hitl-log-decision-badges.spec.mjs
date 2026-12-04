import { expect, label, test, visit } from './fixtures.mjs';

const logsPath = '/api/hitl/logs';
const allowed = new Set([logsPath, '/api/auth/validate', '/api/notifications/summary']);
const decisions = [
    ['approve', '通过', 'green'], ['reject', '拒绝', 'red'],
    ['APPROVE', '通过', 'green'], [' Reject ', '拒绝', 'grey'],
    [' FUTURE_BOOK_REVIEW_STAGE ', 'future_book_review_stage', 'grey'],
    ['', '—', 'grey'], [null, '—', 'grey']
];
const logs = decisions.map(([decision], index) => ({
    id: `library-history-${index + 1}`,
    toolName: `图书馆目录校订 ${index + 1}`,
    conversationId: `library-notes-${index + 1}`,
    decidedBy: 'human',
    comment: '虚构馆藏意见',
    decision,
    createdAt: new Date(Date.UTC(2026, 10, 1, 8, index)).toISOString()
}));

test.use({ appPermissions: ['auth:self', 'hitl:read'], reducedMotion: 'reduce' });

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: passive library decisions keep their labels and positions`, async ({ page, mockApi }, info) => {
        await page.clock.install();
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
            mockApi.unexpected.push(`Unexpected request in HITL log decision test: ${request.method()} ${pathname}`);
            return route.abort();
        });
        mockApi.respond('GET', logsPath, { json: { items: logs, total: logs.length, retentionDays: 30 } });
        const main = await visit(page, 'hitl?tab=logs');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(main.getByRole('tab', { name: label('hitl.tabLogs'), exact: true })).toHaveAttribute('aria-selected', 'true');
        const panel = main.locator('.hitl-logs-panel');
        const grid = panel.getByRole('grid');
        const column = key => grid.getByRole('columnheader', { name: label('hitl.' + key), exact: true })
            .evaluate(el => el.cellIndex);
        const [decisionIndex, reviewerIndex, timeIndex] = await Promise.all(['colDecision', 'colDecidedBy', 'colTime'].map(column));
        const filters = panel.locator('.cs-table-toolbar').getByRole('combobox');
        await expect(filters).toHaveCount(2);
        for (const filter of await filters.all()) await expect(filter).toContainText('全部');
        const rows = grid.locator('tbody').getByRole('row');
        await expect(rows).toHaveCount(logs.length);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 400));
        const data = [];
        for (const [index, [, text, tone]] of decisions.entries()) {
            const row = rows.nth(index);
            await expect(row).toContainText(logs[index].toolName);
            const cells = row.getByRole('gridcell');
            const decision = cells.nth(decisionIndex);
            const badge = decision.locator('.semi-tag, .hitl-log-decision-badge');
            const time = await page.evaluate(stamp => new Date(stamp).toLocaleString('zh-CN', { hour12: false }), logs[index].createdAt);
            await expect(badge).toHaveText(text);
            await expect(cells.nth(reviewerIndex)).toHaveText('人工');
            await expect(cells.nth(timeIndex)).toHaveText(time);
            await expect(decision.getByRole('button')).toHaveCount(0);
            await expect(decision.getByRole('status')).toHaveCount(0);
            await expect(decision.locator('[title], [tabindex], [aria-live], [aria-describedby]')).toHaveCount(0);
            const geometry = await badge.evaluate((el, { tone, timeIndex, reviewerIndex }) => {
                const probe = document.createElement('span');
                probe.style.color = `rgba(var(--semi-${tone}-8), 1)`;
                probe.style.backgroundColor = `rgba(var(--semi-${tone}-5), 0.15)`;
                el.after(probe);
                const expected = [getComputedStyle(probe).color, getComputedStyle(probe).backgroundColor];
                probe.remove();
                const css = getComputedStyle(el);
                const cell = el.closest('td');
                const row = el.closest('tr');
                const rowBox = row.getBoundingClientRect();
                const round = n => Math.round(n * 10) / 10;
                const relative = (node, origin) => {
                    const b = node.getBoundingClientRect();
                    return [b.x - origin.x, b.y - origin.y, b.width, b.height].map(round);
                };
                return {
                    expected, colors: [css.color, css.backgroundColor], font: [css.fontSize, css.lineHeight, css.fontWeight],
                    radius: css.borderRadius,
                    badge: relative(el, cell.getBoundingClientRect()), decisionCell: relative(cell, rowBox),
                    reviewerCell: relative(row.cells[reviewerIndex], rowBox), timeCell: relative(row.cells[timeIndex], rowBox),
                    metadata: [el.getAttribute('aria-label'), el.getAttribute('role'), el.tabIndex]
                };
            }, { tone, timeIndex, reviewerIndex });
            expect(geometry.colors).toEqual(geometry.expected);
            expect(geometry.font).toEqual(['12px', '16px', '400']);
            expect(geometry.badge[3]).toBe(20);
            expect(geometry.metadata).toEqual([`Tag: ${text}`, null, -1]);
            const accessibility = await decision.ariaSnapshot();
            expect(accessibility).toContain(`Tag: ${text}`);
            data.push({ text, time, accessibility, ...geometry });
        }
        const scroller = await grid.evaluate(el => {
            const scroller = el.closest('.cs-table-scroll');
            return [scroller.clientWidth, scroller.scrollWidth, document.documentElement.clientWidth, document.documentElement.scrollWidth];
        });
        const first = rows.first().getByRole('gridcell').nth(decisionIndex).locator('.semi-tag, .hitl-log-decision-badge');
        const readsBeforeHover = mockApi.calls('GET', logsPath).length;
        await first.hover();
        await page.clock.runFor(700);
        await expect(panel.getByRole('tooltip')).toHaveCount(0);
        expect(mockApi.calls('GET', logsPath)).toHaveLength(readsBeforeHover);
        expect([...new Set(mockApi.calls('GET', logsPath).map(call => call.query))]).toEqual(['?page=1&pageSize=20']);
        expect(mockApi.writes()).toEqual([]);
        await expect(page).toHaveURL(/#\/hitl\?tab=logs$/);
        await info.attach('decision-layout', { body: JSON.stringify({ data, scroller }), contentType: 'application/json' });
        await info.attach('decision-sample', { body: await first.screenshot(), contentType: 'image/png' });
    });
}
