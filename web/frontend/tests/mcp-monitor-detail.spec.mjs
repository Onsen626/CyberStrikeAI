import { expect, label, test, visit } from './fixtures.mjs';

const list = '/api/monitor';
const stats = list + '/stats';
const timeline = list + '/calls-timeline';
const record = {
    id: 'catalog note #1',
    toolName: '地方志馆藏校订',
    status: 'completed',
    startTime: '2026-11-01T08:42:11Z',
    duration: 125_000_000,
    conversationId: 'reading-room-notes',
    arguments: { collection: '春季馆藏' },
    result: { summary: '纸本与目录一致' }
};
const detail = list + '/execution/' + encodeURIComponent(record.id);
const allowed = new Set([list, stats, timeline, detail, '/api/auth/validate', '/api/notifications/summary']);
const prefix = 'mcp-monitor?source=library';
const closed = { source: 'library' };
const opened = { ...closed, id: record.id };
const params = url => Object.fromEntries(new URLSearchParams(new URL(url).hash.split('?')[1]));
const header = '.semi-sidesheet-header, .cs-fluid-drawer-header';
const footer = '.semi-sidesheet-footer, .cs-fluid-drawer-footer';
const mask = '.semi-sidesheet-mask, .cs-fluid-drawer-backdrop';
const detailName = label('mcpMonitor.viewDetail', '查看详情');
const activeTag = page => page.evaluate(() => document.activeElement.tagName);

test.use({ appPermissions: ['auth:self', 'mcp:read', 'monitor:read'] });

async function open(page, mockApi, width, theme, response, url = prefix) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', list, { json: { executions: [record], total: 1 } });
    mockApi.respond('GET', stats, { json: { summary: {}, topTools: [] } });
    mockApi.respond('GET', timeline, { json: { summary: {}, points: [] } });
    mockApi.respond('GET', detail, response);
    return visit(page, url);
}

async function closeFromFooter(page, panel, width) {
    await page.evaluate(mask => {
        window.monitorClose = new Promise((resolve, reject) => {
            document.addEventListener('click', () => {
                const deadline = performance.now() + 1500;
                const sample = () => {
                    const params = new URLSearchParams(location.hash.split('?')[1]);
                    if (params.has('id') || getComputedStyle(document.body).overflowY === 'hidden') {
                        if (performance.now() >= deadline) return reject(new Error('Monitor drawer did not unlock scrolling on close'));
                        requestAnimationFrame(sample);
                        return;
                    }
                    const overlay = document.querySelector(mask);
                    resolve({ mounted: Boolean(overlay), intercepts: Boolean(overlay && document.elementFromPoint(16, 160) === overlay) });
                };
                requestAnimationFrame(sample);
            }, { once: true, capture: true });
        });
    }, mask);
    await panel.locator(footer).getByRole('button', { name: '关闭', exact: true }).click();
    await expect.poll(() => params(page.url())).toEqual(closed);
    const close = await page.evaluate(() => window.monitorClose);
    expect(close.mounted).toBe(true);
    if (width === 1440) expect(close.intercepts).toBe(true);
    await expect(panel).toHaveCount(0);
    await expect(page.locator(mask)).toHaveCount(0);
    await expect.poll(() => activeTag(page)).toBe('BODY');
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`monitor detail at ${width}px retains its read-only layout, focus and closing mask`, async ({ page, mockApi }) => {
        const main = await open(page, mockApi, width, theme, { json: record });
        const panel = page.getByRole('dialog');
        const trigger = main.getByRole('button', { name: detailName, exact: true });
        const show = async () => {
            await trigger.press('Enter');
            await expect.poll(() => params(page.url())).toEqual(opened);
            await expect(panel.locator('dl').getByText(record.toolName, { exact: true })).toBeVisible();
        };
        expect(mockApi.calls('GET', detail)).toHaveLength(0);
        await show();
        await expect(trigger).toBeFocused();
        await expect.poll(() => panel.evaluate(el => [
            el.offsetWidth, el.offsetHeight, Math.round(el.getBoundingClientRect().right),
            (el.querySelector('.semi-sidesheet-header, .cs-fluid-drawer-header')).offsetHeight,
            (el.querySelector('.semi-sidesheet-body, .cs-fluid-drawer-body')).offsetHeight,
            (el.querySelector('.semi-sidesheet-footer, .cs-fluid-drawer-footer')).offsetHeight
        ])).toEqual([Math.min(720, width), 900, width, 68, 752, 80]);
        await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
        await expect(panel.getByText('125 ms', { exact: true })).toBeVisible();
        await expect(panel.getByText(record.conversationId, { exact: true })).toBeVisible();
        await expect(panel.locator('pre')).toHaveText([
            '{\n  "collection": "春季馆藏"\n}', '{\n  "summary": "纸本与目录一致"\n}'
        ]);
        await expect(panel.getByRole('button', { name: '终止', exact: true })).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(panel).toBeVisible();
        const close = panel.locator(footer).getByRole('button', { name: '关闭', exact: true });
        await close.focus();
        await page.keyboard.press('Tab');
        await expect.poll(() => activeTag(page)).toBe('BODY');
        await closeFromFooter(page, panel, width);

        await show();
        if (width === 1440) {
            await page.mouse.move(16, 160);
            await page.mouse.down();
            expect(params(page.url())).toEqual(opened);
            await page.mouse.up();
        } else {
            await panel.locator(header).getByRole('button').click();
        }
        await expect(panel).toHaveCount(0);
        await expect.poll(() => params(page.url())).toEqual(closed);
        expect(mockApi.calls('GET', detail)).toHaveLength(2);
        expect(mockApi.writes()).toEqual([]);
    });
}

test('monitor detail deep link exposes a named drawer, no error footer, and a read-only retry', async ({ page, mockApi }) => {
    const url = prefix + '&id=' + encodeURIComponent(record.id);
    await open(page, mockApi, 1440, 'light', { status: 503, json: { error: '暂时读不到馆藏记录' } }, url);
    const panel = page.getByRole('dialog', { name: detailName, exact: true });
    await expect(panel.getByText('暂时读不到馆藏记录', { exact: true })).toBeVisible({ timeout: 1500 });
    await expect(panel.locator(footer)).toHaveCount(0);
    await expect.poll(() => activeTag(page)).toBe('BODY');
    expect(params(page.url())).toEqual(opened);

    mockApi.respond('GET', detail, { json: { ...record, status: 'running', result: null } });
    const before = mockApi.calls('GET', detail).length;
    await panel.getByRole('button', { name: label('common.refresh', '刷新'), exact: true }).press('Enter');
    await expect(panel.getByRole('button', { name: '终止', exact: true })).toBeDisabled();
    await expect(panel.getByText(/尚无返回/)).toBeVisible();
    expect(mockApi.calls('GET', detail)).toHaveLength(before + 1);
    await closeFromFooter(page, panel, 1440);
    expect(mockApi.writes()).toEqual([]);
});
