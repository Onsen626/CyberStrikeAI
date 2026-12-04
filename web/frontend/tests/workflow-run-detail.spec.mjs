import { expect, label, test, visit } from './fixtures.mjs';

const catalog = '/api/workflows';
const pending = catalog + '/runs/pending';
const run = {
    id: 'library run #2', status: 'awaiting_hitl', workflow_id: '河岸馆藏复核',
    workflow_version: 3, started_at: '2026-11-01T08:00:00Z', pending_hitl_node_id: 'book-review'
};
const detail = catalog + '/runs/' + encodeURIComponent(run.id);
const replay = detail + '/replay';
const root = 'workflows?tab=runs&source=library';
const allowed = new Set([catalog, pending, detail, replay, '/api/auth/validate', '/api/notifications/summary']);
const traceTitle = label('workflows.dryRunTrace', '试运行轨迹');
const nodeName = i => 'library-note-' + (i + 1);
const stepName = i => 'library-step-' + (i + 1);
const time = i => new Date(Date.UTC(2026, 10, 1, 8, i)).toISOString();
const status = i => ['completed', 'failed', 'archive_review'][i % 3];
const nodeRuns = Array.from({ length: 9 }, (_, i) => ({
    id: `node-${i}`, node_id: nodeName(i), status: status(i), started_at: time(i),
    ...(i === 0 ? { output_json: '{"note":"纸本目录已复核"}' } : {}),
    ...(i === 1 ? { error: '虚构馆藏尚无索引' } : {}),
}));
const steps = Array.from({ length: 8 }, (_, i) => ({
    step: i + 1, nodeRunId: `step-${i}`, nodeId: stepName(i),
    status: status(i), startedAt: time(i), input: { book: '馆藏样例' }, output: { count: i }
}));
const header = '.semi-sidesheet-header, .cs-fluid-drawer-header';
const body = '.semi-sidesheet-body, .cs-fluid-drawer-body';
const footer = '.semi-sidesheet-footer, .cs-fluid-drawer-footer';
const mask = '.semi-sidesheet-mask, .cs-fluid-drawer-backdrop';

test.use({ appPermissions: ['auth:self', 'workflow:read'] });

async function open(page, mockApi, width, theme, { direct = false, empty = false } = {}) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', catalog, { json: { workflows: [] } });
    mockApi.respond('GET', pending, { json: { runs: [run] } });
    mockApi.respond('GET', detail, { json: { run, nodeRuns: empty ? [] : nodeRuns } });
    mockApi.respond('GET', replay, { json: { steps: empty ? [] : steps } });
    return visit(page, direct ? root + '&run=' + encodeURIComponent(run.id) : root);
}

const params = page => Object.fromEntries(new URLSearchParams(new URL(page.url()).hash.split('?')[1]));
const closed = { tab: 'runs', source: 'library' };

async function closeAndObserve(page, panel, width) {
    await page.evaluate(selector => {
        window.runClose = new Promise((resolve, reject) => {
            document.addEventListener('click', () => {
                const deadline = performance.now() + 1500;
                const sample = () => {
                    const params = new URLSearchParams(location.hash.split('?')[1]);
                    if (params.has('run') || getComputedStyle(document.body).overflowY === 'hidden') {
                        if (performance.now() >= deadline) return reject(new Error('Run drawer did not unlock on close'));
                        requestAnimationFrame(sample);
                        return;
                    }
                    const overlay = document.querySelector(selector);
                    resolve({ mounted: Boolean(overlay), intercepts: !!overlay && document.elementFromPoint(16, 160) === overlay });
                };
                requestAnimationFrame(sample);
            }, { once: true, capture: true });
        });
    }, mask);
    await panel.locator(footer).getByRole('button', { name: '关闭', exact: true }).click();
    const closing = await page.evaluate(() => window.runClose);
    expect(closing.mounted).toBe(true);
    if (width === 1440) expect(closing.intercepts).toBe(true);
    await expect(page.locator(mask)).toHaveCount(0);
    await expect(panel).toHaveCount(0);
    expect(params(page)).toEqual(closed);
    await expect.poll(() => page.evaluate(() => document.activeElement.tagName)).toBe('BODY');
}

function timelineGeometry(list) {
    return list.evaluate(el => {
        const row = el.children[0];
        const marker = row.querySelector('.semi-timeline-item-head');
        const dot = marker ? getComputedStyle(marker) : getComputedStyle(row, '::before');
        const box = el.getBoundingClientRect();
        const summary = row.querySelector('code').getBoundingClientRect();
        return {
            size: [el.offsetWidth, el.offsetHeight, el.scrollHeight],
            rows: [...el.children].map(item => item.offsetHeight),
            firstText: Math.round(summary.x - box.x),
            dot: [dot.width, dot.height, dot.backgroundColor]
        };
    });
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`read-only run history at ${width}px preserves replay, scrolling, and close behavior`, async ({ page, mockApi }) => {
        const main = await open(page, mockApi, width, theme);
        const trigger = main.getByRole('button', { name: '详情', exact: true });
        expect(mockApi.calls('GET', detail)).toHaveLength(0);
        await trigger.press('Enter');
        const panel = page.getByRole('dialog');
        await expect(panel.getByText('节点执行记录（9）', { exact: true })).toBeVisible();
        await expect(panel.getByText(`${traceTitle}（8 步）`, { exact: true })).toBeVisible();
        await expect.poll(() => params(page)).toEqual({ ...closed, run: run.id });
        await expect(trigger).toBeFocused();
        await expect(panel.getByRole('button', { name: /^(通过|拒绝)$/ })).toHaveCount(0);
        await expect(panel.getByPlaceholder('审批备注（可选）')).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(panel).toBeVisible();

        const nodeList = panel.getByRole('list').filter({ has: page.getByText(nodeName(0), { exact: true }) });
        const stepList = panel.getByRole('list').filter({ has: page.getByText(stepName(0), { exact: true }) });
        const nodes = nodeList.getByRole('listitem');
        const replayRows = stepList.getByRole('listitem');
        await expect(nodes).toHaveCount(9);
        await expect(replayRows).toHaveCount(8);
        await expect(nodes.nth(0)).toContainText('已完成');
        await expect(nodes.nth(1)).toContainText('虚构馆藏尚无索引');
        await expect(nodes.nth(2)).toContainText('archive_review');
        await expect(nodes.nth(8)).toContainText(nodeName(8));
        await expect(replayRows.nth(7)).toContainText(stepName(7));
        await expect(nodes.nth(0)).toContainText(await page.evaluate(stamp =>
            new Date(stamp).toLocaleString('zh-CN', { hour12: false }), time(0)));

        await expect.poll(() => panel.evaluate(el => Math.round(el.getBoundingClientRect().right))).toBe(width);
        const shell = await panel.evaluate((el, parts) =>
            [el.offsetWidth, ...parts.map(selector => el.querySelector(selector).offsetHeight)], [header, body, footer]);
        const labelWidth = await replayRows.first().locator('code').first().evaluate(code => {
            const range = document.createRange();
            range.setStartBefore(code.previousElementSibling);
            range.setEndBefore(code);
            return range.getBoundingClientRect().width;
        });
        const timeline = [await timelineGeometry(nodeList), await timelineGeometry(stepList)];
        console.log('workflow-run detail layout', width, JSON.stringify({ shell, timeline }));
        expect(shell).toEqual([Math.min(width, 820), 68, 752, 80]);
        const dot = ['9px', '9px', width === 1440 ? 'rgb(59, 179, 70)' : 'rgb(93, 194, 100)'];
        expect(timeline).toEqual([
            { size: [width === 1440 ? 772 : 342, 420, 692], rows: [126, 88, 66, 66, 66, 66, 66, 66, 66], firstText: 33, dot },
            { size: [width === 1440 ? 772 : 342, 420, 1024], rows: Array(8).fill(126), firstText: Math.round(33 + labelWidth), dot }
        ]);
        expect(await nodeList.evaluate(el => { el.scrollTop = 120; return el.scrollTop; })).toBe(120);
        expect(await stepList.evaluate(el => el.scrollTop)).toBe(0);
        await nodeList.evaluate(el => { el.scrollTop = 0; });

        await nodes.nth(0).getByRole('button', { name: '展开', exact: true }).press('Enter');
        await expect(nodes.nth(0).locator('pre')).toContainText('纸本目录已复核');
        await replayRows.nth(0).getByRole('button', { name: '展开', exact: true }).press('Enter');
        await expect(replayRows.nth(0).locator('pre')).toContainText('馆藏样例');
        const counts = [detail, replay].map(path => mockApi.calls('GET', path).length);
        expect(counts).toEqual([2, 2]);
        await panel.locator(footer).getByRole('button', { name: '关闭', exact: true }).focus();
        await page.keyboard.press('Tab');
        await expect.poll(() => page.evaluate(() => document.activeElement.tagName)).toBe('BODY');
        await closeAndObserve(page, panel, width);
        expect([detail, replay].map(path => mockApi.calls('GET', path).length)).toEqual(counts);
        expect(mockApi.writes()).toEqual([]);
    });
}

test('the drawer and both histories have accessible names', async ({ page, mockApi }) => {
    await open(page, mockApi, 1440, 'light', { direct: true });
    const panel = page.getByRole('dialog');
    await expect(panel.getByText(stepName(0), { exact: true })).toBeVisible();
    await expect(panel).toHaveAccessibleName(traceTitle, { timeout: 1500 });
    await expect(panel.getByRole('list', { name: '节点执行记录（9）', exact: true })).toBeVisible();
    await expect(panel.getByRole('list', { name: `${traceTitle}（8 步）`, exact: true })).toBeVisible();
    expect(mockApi.writes()).toEqual([]);
});

test('empty histories keep their messages and can close by the heading control', { tag: '@mobile' }, async ({ page, mockApi }) => {
    await open(page, mockApi, 390, 'dark', { direct: true, empty: true });
    const panel = page.getByRole('dialog');
    await expect(panel.getByText('暂无节点执行记录', { exact: true })).toBeVisible();
    await expect(panel.getByText(label('workflows.dryRunNoTrace', '暂无轨迹'), { exact: true })).toBeVisible();
    expect(await panel.locator('.workflow-timeline').evaluateAll(lists => lists.map(el => el.offsetHeight))).toEqual([36, 36]);
    await panel.locator(header).getByRole('button').click();
    await expect(page.locator(mask)).toHaveCount(0);
    expect(params(page)).toEqual(closed);
    expect(mockApi.writes()).toEqual([]);
});
