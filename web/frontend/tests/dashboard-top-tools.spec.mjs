import { expect, label, test } from './fixtures.mjs';

const stats = '/api/monitor/stats';
const longName = '馆藏类别年代出版地与索书号对照目录'.repeat(10);
const recent = [
    { name: longName, count: 1234, calls: 1 },
    { toolName: '图书馆目录整理', calls: '140' },
    { name: '馆藏版本归类', totalCalls: 30 },
    { count: 0, calls: 99 },
    { name: '书目等候登记' },
    { name: '馆藏分类未统计', count: -4 },
    { name: '图书注记无数据', count: '' },
    { name: '版本分组核对', calls: 7 },
    { name: '第九项馆藏分类', count: 9999 }
];
const expected = [
    [longName, '1,234 次', 100],
    ['图书馆目录整理', '140 次', 11],
    ['馆藏版本归类', '30 次', 2],
    ['未命名工具', '0 次', 0],
    ['书目等候登记', '— 次', null],
    ['馆藏分类未统计', '— 次', null],
    ['图书注记无数据', '— 次', null],
    ['版本分组核对', '7 次', 1]
];
const supplemental = {
    '/api/agent-loop/tasks': { tasks: [] },
    '/api/vulnerabilities/stats': {},
    '/api/vulnerabilities': { vulnerabilities: [] },
    '/api/batch-tasks': { queues: [] },
    '/api/usage/tokens': {},
    '/api/knowledge/stats': {},
    '/api/skills/stats': {},
    '/api/roles': { roles: [] },
    '/api/multi-agent/markdown-agents': { agents: [] },
    '/api/hitl/pending': { items: [] },
    '/api/external-mcp/stats': {},
    '/api/webshell/connections': { connections: [] },
    '/api/c2/listeners': { listeners: [] },
    '/api/c2/sessions': { sessions: [] },
    '/api/projects/dashboard-summary': { projects: [], recent_facts: [] },
    '/api/config/tools': {}
};
const allowed = new Set([...Object.keys(supplemental), stats, '/api/auth/validate', '/api/notifications/summary']);
test.use({ appPermissions: ['auth:self', 'dashboard:read'] });

async function openDashboard(page, mockApi, response, width, theme, pendingRisk) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: width === 390 ? 'reduce' : 'no-preference' });
    await page.route('**/*', route => {
        const request = route.request(), { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    for (const [pathname, json] of Object.entries(supplemental)) mockApi.respond('GET', pathname, { json });
    if (pendingRisk !== undefined) {
        mockApi.respond('GET', '/api/vulnerabilities/stats', (_, url) => ({
            json: url.searchParams.get('status') === 'open' ? pendingRisk : {}
        }));
    }
    mockApi.respond('GET', stats, response);
    await page.goto('/static/app/#/dashboard');
    const main = page.locator('#main-content');
    return main.locator('.cs-section-card').filter({
        has: page.getByText(label('dashboard.toolsTop', '工具调用 Top'), { exact: true })
    });
}

function progressMetrics(el, colorToken) {
    const track = el.firstElementChild;
    const fill = track.firstElementChild;
    const rect = track.getBoundingClientRect();
    const css = getComputedStyle(el), trackCss = getComputedStyle(track), fillCss = getComputedStyle(fill);
    const probe = document.createElement('span');
    probe.style.color = `var(${colorToken})`;
    el.append(probe);
    const expectedColor = getComputedStyle(probe).color;
    probe.remove();
    return {
        height: rect.height, margins: [css.marginTop, css.marginBottom], radius: trackCss.borderRadius,
        fill: Math.round(10000 * fill.getBoundingClientRect().width / rect.width) / 100,
        color: fillCss.backgroundColor, expectedColor, background: trackCss.backgroundColor,
        transition: fillCss.transitionDuration
    };
}

function measure(el) {
    const css = getComputedStyle(el);
    const { width, height } = el.getBoundingClientRect();
    return {
        box: [width, height].map(value => Math.round(value * 100) / 100),
        font: [css.fontSize, css.lineHeight, css.fontWeight, css.color],
        padding: css.padding, border: css.borderBottomWidth,
        overflow: [css.whiteSpace, css.overflowX, css.textOverflow],
        clipped: el.scrollWidth > el.clientWidth
    };
}

test.afterEach(async ({ page, mockApi }) => {
    expect(mockApi.requests.filter(req => req.method !== 'GET' || !allowed.has(req.path))).toEqual([]);
    expect(mockApi.writes()).toEqual([]);
    const calls = mockApi.calls('GET', stats);
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every(call => call.query === '?top=8')).toBe(true);
    await expect(page).toHaveURL(/#\/dashboard$/);
});

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: TopTools keeps order, counts, missing values and long-name clipping`, async ({ page, mockApi }) => {
        let release;
        const pending = new Promise(resolve => { release = resolve; });
        const card = await openDashboard(page, mockApi, async () => {
            await pending;
            return { json: { summary: {}, topTools: recent } };
        }, width, theme);
        try {
            await expect(card.getByText('正在加载数据', { exact: true })).toBeVisible();
            await expect(card.getByText('正在读取最新记录，请稍候。', { exact: true })).toBeVisible();
        } finally { release(); }
        const list = card.getByRole('list');
        const rows = list.getByRole('listitem');
        await expect(rows).toHaveCount(8);
        await expect(list.getByRole('button')).toHaveCount(0);
        await expect(list.getByRole('link')).toHaveCount(0);
        await expect(card.getByText(recent[8].name, { exact: true })).toHaveCount(0);
        for (const [index, [name, count, percent]] of expected.entries()) {
            const row = rows.nth(index);
            await expect(row.getByText(String(index + 1), { exact: true })).toBeVisible();
            await expect(row.getByTitle(name, { exact: true })).toHaveText(name);
            await expect(row.getByText(count, { exact: true })).toBeVisible();
            const progress = row.getByRole('progressbar');
            if (percent === null) {
                await expect(progress).toHaveCount(0);
            } else {
                await expect(progress).toHaveAccessibleName(`${name}调用次数`);
                await expect(progress).toHaveAttribute('aria-valuemin', '0');
                await expect(progress).toHaveAttribute('aria-valuemax', '100');
                await expect(progress).toHaveAttribute('aria-valuenow', String(percent));
                await expect(progress).toHaveAttribute('aria-valuetext', count);
            }
        }
        const first = rows.first();
        const name = first.getByTitle(longName, { exact: true });
        const rank = first.getByText('1', { exact: true });
        const count = first.getByText('1,234 次', { exact: true });
        const metrics = await Promise.all([list, first, rows.nth(4), rank, name, count, first.getByRole('progressbar')].map(item => item.evaluate(measure)));
        console.log('top tools metrics', width, JSON.stringify(metrics));
        const desktop = width === 1440;
        expect([0, 1, 2, 3, 6].map(index => metrics[index].box)).toEqual(desktop
            ? [[351.09, 461], [351.09, 63], [351.09, 49], [20, 24], [319.09, 4]]
            : [[324, 461], [324, 63], [324, 49], [20, 24], [292, 4]]);
        expect(metrics.slice(4, 6).map(item => item.box[1])).toEqual([20, 16]);
        const heading = await first.locator('.dashboard-tool-heading').boundingBox();
        const [nameBox, countBox] = await Promise.all([name.boundingBox(), count.boundingBox()]);
        expect(nameBox.x).toBeCloseTo(heading.x, 1);
        expect(countBox.x + countBox.width).toBeCloseTo(heading.x + heading.width, 1);
        expect(countBox.x - nameBox.x - nameBox.width).toBeCloseTo(12, 1);
        expect(metrics[5].clipped).toBe(false);
        expect(metrics.slice(3, 6).map(item => item.font)).toEqual([
            ['12px', '24px', '400', desktop ? 'rgb(115, 127, 147)' : 'rgb(146, 159, 181)'],
            ['14px', '20px', '400', desktop ? 'rgb(25, 36, 56)' : 'rgb(232, 237, 246)'],
            ['12px', '16px', '400', desktop ? 'rgb(70, 82, 105)' : 'rgb(189, 199, 216)']
        ]);
        expect(metrics[4].overflow).toEqual(['nowrap', 'hidden', 'ellipsis']);
        expect(metrics[4].clipped).toBe(true);
        expect(metrics[4].box[0]).toBeLessThan(metrics[1].box[0]);
        const missing = rows.nth(4);
        const missingName = missing.getByTitle(expected[4][0], { exact: true });
        const offset = (await missingName.boundingBox()).y - (await missing.boundingBox()).y;
        console.log('top tools missing row offset', width, offset);
        expect(offset).toBe(14);
        const bar = first.getByRole('progressbar');
        const progress = await bar.evaluate(progressMetrics, '--semi-color-primary');
        console.log('top tools progress', width, JSON.stringify(progress));
        expect(progress).toMatchObject({ height: 4, margins: ['4px', '4px'], radius: '6px', fill: 100,
            color: progress.expectedColor, background: desktop ? 'rgba(36, 55, 88, 0.035)' : 'rgba(167, 184, 215, 0.043)' });
        expect(progress.transition).toBe(desktop ? '0.3s' : '0s');
    });
}

for (const [width, theme, bySeverity, displayed, value, spoken, tone, token] of [
    [1440, 'light', {}, '0', 0, '0', 'safe', '--semi-color-success'],
    [390, 'dark', { high: 1, medium: 1, low: 1 }, '7.5', 7.5, '7.5', 'medium', '--semi-color-warning'],
    [1440, 'light', { critical: 12, high: 1 }, '125+', 100, '125+', 'severe', '--semi-color-danger'],
    [390, 'dark', { critical: '' }, '—', 0, label('common.noData', '暂无数据'), 'unknown', '--semi-color-text-2']
]) {
    test(`${width}px ${theme}: weighted risk keeps ${displayed} and announces the displayed value`, async ({ page, mockApi }, info) => {
        const card = await openDashboard(page, mockApi, { json: { summary: {}, topTools: [recent[0]] } }, width, theme,
            { by_severity: bySeverity });
        await expect(card.getByText('1,234 次', { exact: true })).toBeVisible();
        const summary = page.locator('#main-content .dashboard-risk-score');
        await expect(summary.locator('strong')).toHaveText(displayed);
        await expect(summary).toHaveAttribute('data-tone', tone);
        const bar = summary.getByRole('progressbar', { name: label('dashboard.riskScore', '加权风险分'), exact: true });
        await expect(bar).toHaveAttribute('aria-valuemin', '0');
        await expect(bar).toHaveAttribute('aria-valuemax', '100');
        await expect(bar).toHaveAttribute('aria-valuenow', String(value));
        const read = () => bar.evaluate(progressMetrics, token);
        await expect.poll(async () => (await read()).fill).toBeCloseTo(value, 1);
        const progress = await read();
        await info.attach('risk-track-layout', { body: JSON.stringify(progress), contentType: 'application/json' });
        console.log('risk score progress', displayed, JSON.stringify(progress));
        expect(progress).toMatchObject({ height: 4, margins: ['4px', '4px'], radius: '6px', color: progress.expectedColor,
            background: theme === 'light' ? 'rgba(36, 55, 88, 0.035)' : 'rgba(167, 184, 215, 0.043)' });
        await expect(bar).toHaveAttribute('aria-valuetext', spoken, { timeout: 1500 });
    });
}

for (const [width, theme, response, title, description] of [
    [1440, 'light', { json: { summary: {}, topTools: [] } }, '暂无工具调用', '执行任务后，可在这里查看使用最多的工具。'],
    [390, 'dark', { json: { summary: {}, topTools: [] } }, '暂无工具调用', '执行任务后，可在这里查看使用最多的工具。'],
    [390, 'dark', { status: 503, json: { error: '馆藏统计暂未返回' } }, '数据暂不可用', '未能取得数据，请稍后刷新重试。']
]) {
    test(`${width}px ${theme}: TopTools displays ${title}`, async ({ page, mockApi }) => {
        const card = await openDashboard(page, mockApi, response, width, theme);
        const heading = card.getByText(title, { exact: true });
        const note = card.getByText(description, { exact: true });
        await expect(heading).toBeVisible();
        await expect(note).toBeVisible();
        await expect(card.getByRole('list')).toHaveCount(0);
        const box = card.locator('.dashboard-summary-empty');
        const metrics = await Promise.all([box, heading, note].map(item => item.evaluate(measure)));
        console.log('top tools empty', width, title, JSON.stringify(metrics));
        expect(metrics[0].box).toEqual([width === 1440 ? 351.09 : 324, 130.39]);
        expect(metrics[1].font.slice(0, 3)).toEqual(['14px', '22px', '400']);
        expect(metrics[2].font.slice(0, 3)).toEqual(['12px', '20.4px', '400']);
    });
}
