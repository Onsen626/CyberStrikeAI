import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

const list = '/api/monitor', stats = list + '/stats', timeline = list + '/calls-timeline';
const allowed = new Set([list, stats, timeline, '/api/auth/validate', '/api/notifications/summary']);
const summary = { totalCalls: 61, successCalls: 61, failedCalls: 0, runningCalls: 0, toolCount: 0 };
const query = (page = 1, filters = {}) => ({ page: String(page), page_size: '20', ...filters });
const catalog = '河畔馆藏';
const placeholder = label('mcp.toolSearchPlaceholder');

test.use({ appPermissions: ['auth:self', 'mcp:read', 'monitor:read'], reducedMotion: 'reduce' });

async function open(page, mockApi, width) {
    await page.clock.install();
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: width === 390 ? 'dark' : 'light' });
    await page.route('**/*', route => {
        const request = route.request(), { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
        mockApi.unexpected.push(`Unexpected request in monitor filter test: ${request.method()} ${pathname}`);
        return route.abort();
    });
    mockApi.respond('GET', list, (_entry, url) => ({
        // Report pagination metadata without exposing any execution row or operation.
        json: { executions: [], total: 61, page: Number(url.searchParams.get('page')), retentionDays: 30, summary }
    }));
    mockApi.respond('GET', stats, { json: { summary, topTools: [] } });
    mockApi.respond('GET', timeline, { json: { points: [], summary: { totalCalls: 61, peak: 0 } } });
    const main = await visit(page, 'mcp-monitor');
    const toolbar = main.locator('.cs-table-toolbar-main').filter({ has: page.getByPlaceholder(placeholder, { exact: true }) });
    const input = toolbar.getByPlaceholder(placeholder, { exact: true });
    const status = toolbar.getByRole('combobox');
    await expect(input).toBeVisible();
    await expect(status).toBeVisible();
    await expect(main.getByText(label('mcpMonitor.noExecutions'), { exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 400));
    const requests = () => mockApi.calls('GET', list).map(call => Object.fromEntries(new URLSearchParams(call.query)));
    const sideReads = () => [stats, timeline].map(path => mockApi.calls('GET', path).length);
    const nextPage = async () => {
        await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
        await expect.poll(() => requests().at(-1)?.page).toBe('2');
    };
    return { toolbar, input, status, requests, nextPage, sideReads };
}

function box(node, origin = null) {
    return node.evaluate((el, parent) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const round = value => Math.round(value * 10) / 10;
        return {
            position: [rect.x - (parent?.x ?? 0), rect.y - (parent?.y ?? 0), rect.width, rect.height].map(round),
            font: [style.fontSize, style.lineHeight, style.fontWeight],
            textStart: round(rect.x - (parent?.x ?? 0) + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft))
        };
    }, origin);
}

for (const width of [1440, 390]) {
    test(`${width}px: text draft, 350ms boundary and independent clear`, async ({ page, mockApi }, info) => {
        const { toolbar, input, status, requests, nextPage, sideReads } = await open(page, mockApi, width);
        const initialSideReads = sideReads();
        await expect(input).toHaveValue('');
        await expect(status).toContainText('全部');
        expect(requests().every(value => JSON.stringify(value) === JSON.stringify(query()))).toBe(true);
        const wrapper = toolbar.locator('.semi-input-wrapper, .mcp-monitor-filter-input');
        const origin = await toolbar.boundingBox();
        const geometry = { input: await box(wrapper, origin), editable: await box(input, origin), status: await box(status, origin) };
        expect(geometry.input.position).toEqual([0, 0, 220, 32]);
        expect(geometry.editable.font).toEqual(['14px', '30px', '400']);
        expect(geometry.editable.textStart).toBe(33);
        expect(geometry.status.position).toEqual(width === 390 ? [0, 40, 150, 32] : [228, 0, 150, 32]);
        await info.attach('filters-idle', { body: await toolbar.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
        await nextPage();
        const before = requests().length;
        await input.fill(catalog);
        await expect(input).toHaveValue(catalog);
        // Editing resets the page immediately; the new text still has its own delay.
        await expect.poll(() => requests().slice(before)).toEqual([query()]);
        await page.clock.runFor(349);
        expect(requests().slice(before)).toEqual([query()]);
        await page.clock.runFor(1);
        await expect.poll(() => requests().slice(before)).toEqual([query(), query(1, { tool: catalog })]);
        const control = toolbar.locator('.semi-input-clearbtn, .mcp-monitor-filter-clear');
        await input.hover();
        await expect(control).toBeVisible();
        const clearPosition = await box(control, await wrapper.boundingBox());
        expect(clearPosition.position).toEqual([187, 1, 32, 30]);
        await input.focus();
        await page.keyboard.press('Tab');
        const tab = await toolbar.evaluate(el => {
            const target = document.activeElement;
            return el.contains(target) ? target.getAttribute('role') || target.tagName.toLowerCase() : 'outside';
        });
        const clearBefore = requests().length;
        await control.click();
        await expect(input).toHaveValue('');
        const focusAfterClear = await input.evaluate(el => el === document.activeElement);
        await page.clock.runFor(349);
        expect(requests().slice(clearBefore)).toEqual([]);
        await page.clock.runFor(1);
        await expect.poll(() => requests().slice(clearBefore)).toEqual([query()]);
        await expect(control).toHaveCount(0);
        await info.attach('filter-text-observations', { body: JSON.stringify({ geometry, clearPosition, tab, focusAfterClear, requests: requests() }), contentType: 'application/json' });
        expect(tab).toBe('combobox');
        expect(focusAfterClear).toBe(false);
        expect(sideReads()).toEqual(initialSideReads);
        expect(mockApi.writes()).toEqual([]);
        await expect(page).toHaveURL(/#\/mcp-monitor$/);
    });
}

test('status option order, keyboard confirmation, Escape and return to all', { tag: '@mobile' }, async ({ page, mockApi }, info) => {
    const { input, status, requests, nextPage, sideReads } = await open(page, mockApi, 390);
    const initialSideReads = sideReads();
    const candidate = await status.evaluate(el => el.classList.contains('mcp-monitor-status-probe'));
    const menu = page.getByRole('listbox');
    const options = menu.getByRole('option');
    const select = name => options.filter({ hasText: new RegExp(`^${name}$`) });
    const labels = ['全部', '已完成', '执行中', '排队中', '失败', '已拦截', '执行超时', '已终止', '孤儿任务'];
    await nextPage();
    await input.focus();
    await page.keyboard.press('Tab');
    await expect(status).toBeFocused();
    const baseline = requests().length;
    await page.keyboard.press('Enter');
    await page.clock.runFor(100);
    await expect(menu).toBeVisible();
    await expect(options).toHaveText(labels);
    const active = () => status.evaluate(el => {
        const focus = document.activeElement;
        const option = document.getElementById(el.getAttribute('aria-activedescendant')) ||
            document.getElementById(focus.getAttribute('aria-activedescendant')) || focus.closest('[role="option"]') ||
            document.querySelector('[role="option"][data-highlighted], .semi-select-option-focused');
        return { focus: focus === el ? 'trigger' : focus.getAttribute('role') || focus.tagName.toLowerCase(), option: option?.textContent.trim() ?? null };
    });
    const keyboard = { open: await active() };
    await page.keyboard.press('ArrowDown');
    await page.clock.runFor(50);
    keyboard.arrow = await active();
    await page.keyboard.press('Escape');
    await page.clock.runFor(100);
    await expect(menu).toBeHidden();
    keyboard.escape = await active();
    expect(requests()).toHaveLength(baseline);
    await page.keyboard.press('Enter');
    await page.clock.runFor(100);
    await expect(menu).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    keyboard.expandedAfterConfirm = await status.getAttribute('aria-expanded');
    await page.clock.runFor(700);
    await expect(menu).toBeHidden();
    keyboard.enter = { ...await active(), label: (await status.textContent()).trim(), queries: requests().slice(baseline) };
    await nextPage();
    const beforeClick = requests().length;
    await status.click();
    await page.clock.runFor(100);
    await select('失败').click();
    await expect.poll(() => requests().slice(beforeClick)).toEqual([query(1, { status: 'failed' })]);
    await page.clock.runFor(700);
    await expect(menu).toBeHidden();
    const beforeReset = requests().length;
    await status.click();
    await page.clock.runFor(100);
    await select('全部').click();
    await expect.poll(() => requests().slice(beforeReset)).toEqual([query()]);
    await page.clock.runFor(700);
    await expect(status).toContainText('全部');
    await info.attach('filter-status-observations', { body: JSON.stringify({ labels, keyboard, requests: requests() }), contentType: 'application/json' });
    expect(keyboard.open).toEqual({ focus: candidate ? 'option' : 'trigger', option: '全部' });
    expect(keyboard.arrow).toEqual({ focus: candidate ? 'option' : 'trigger', option: '已完成' });
    expect(keyboard.escape).toEqual({ focus: 'trigger', option: null });
    expect(keyboard.expandedAfterConfirm).toBe(candidate ? 'true' : 'false');
    expect(keyboard.enter).toEqual({
        focus: 'trigger', option: null, label: candidate ? '全部' : '执行中',
        queries: [candidate ? query() : query(1, { status: 'running' })]
    });
    expect(sideReads()).toEqual(initialSideReads);
    expect(mockApi.writes()).toEqual([]);
    await expect(page).toHaveURL(/#\/mcp-monitor$/);
});
