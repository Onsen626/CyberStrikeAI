import { checkUnderline } from './underline-appearance.mjs';
import { ASSESSMENT, READ_PERMISSIONS, VULNERABILITY, expect, screenshot, test, visit } from './fixtures.mjs';

const tabs = ['概览', '日志', '发现', '报告', '工具调用'];
const base = id => '/api/deep-assessments/' + id;
function sample(api, id, status) {
    const path = base(id);
    api.respond('GET', path, { json: { task: { ...ASSESSMENT, id, name: '记录 ' + id, status, summary: '已保存的结论 ' + id } } });
    const events = ['整理完成', '开始整理'].map((message, index) => ({
        id: 2-index, created_at: `2026-11-01T08:0${2-index}:00Z`, kind: 'record', message
    }));
    api.respond('GET', path + '/events', (_, url) => ({ json: { events: url.searchParams.has('after') ? [] : events } }));
    api.respond('GET', path + '/acceptance', { json: { rows: [{ number: 1, text: '样本验收条件', status: 'has_evidence', facts: [], receipts: [] }] } });
    api.respond('GET', path + '/vulnerabilities', { json: { total: 1, vulnerabilities: [VULNERABILITY] } });
    api.respond('GET', path + '/vulnerabilities/' + VULNERABILITY.id, { json: { vulnerability: VULNERABILITY } });
    api.respond('GET', path + '/report', { contentType: 'text/markdown', body: '# 原始报告 ' + id });
}
test.use({ appPermissions: READ_PERMISSIONS });
for (const [id, status, state] of [['alpha', 'running', '执行中'], ['beta', 'completed', '已完成']]) {
    test('任务详情五个栏目：' + state, async ({ page, mockApi }) => {
        sample(mockApi, id, status);
        const main = await visit(page, 'deep-assessments?id=' + id);
        await expect(main.getByRole('tab')).toHaveCount(tabs.length);
        for (const [index, name] of tabs.entries()) await expect(main.getByRole('tab').nth(index)).toHaveAccessibleName(name);
        await expect(main.locator('.assessment-meta')).toContainText(state);
        await expect(main.getByRole('button', { name: '暂停', exact: true })).toBeDisabled();
        await expect(main.getByRole('button', { name: '补充方向' })).toHaveCount(0);
        await expect(main.getByText('已保存的结论 ' + id)).toBeVisible();
        await main.getByRole('tab', { name: '日志' }).click();
        await expect(main.locator('.assessment-event-message')).toHaveText(['开始整理', '整理完成']);
        await main.getByRole('tab', { name: '发现' }).click();
        await expect(main.getByText('样本验收条件')).toBeVisible();
        await main.getByText(VULNERABILITY.title, { exact: true }).click();
        await expect(page.getByRole('dialog')).toContainText(VULNERABILITY.evidence);
        await page.keyboard.press('Escape');
        await main.getByRole('tab', { name: '报告' }).click();
        await expect(main.getByRole('heading', { name: '原始报告 ' + id })).toBeVisible();
        expect(mockApi.writes()).toEqual([]);
    });
}

test('工具调用仅来自当前任务的回执，包括空结果和旧监控地址', async ({ page, mockApi }) => {
    const records = [
        { owner: 'alpha', tool: '甲任务资料' }, { owner: 'beta', tool: '乙任务资料' }, { tool: '无归属资料' }
    ];
    mockApi.respond('GET', '/api/monitor/executions', { json: { executions: records } });
    for (const id of ['alpha', 'beta', 'empty']) {
        sample(mockApi, id, 'completed');
        // The real receipt response omits task_id: the server filters by task before pagination.
        const receipts = records.filter(row => row.owner === id).map(({ tool }) => ({ id: 'receipt-' + id, tool, status: 'completed' }));
        mockApi.respond('GET', base(id) + '/receipts', { json: { receipts, has_more: false } });
    }
    for (const id of ['alpha', 'beta', 'empty']) {
        const main = await visit(page, 'deep-assessments?id=' + id + '&tab=tools');
        const content = main.getByRole('tabpanel');
        if (id === 'empty') await expect(content.getByText('暂无工具调用')).toBeVisible();
        else {
            await expect(content.getByText(records.find(row => row.owner === id).tool)).toBeVisible();
            await content.getByRole('button', { name: '查看', exact: true }).click();
            await expect(page.getByRole('dialog')).toContainText('receipt-' + id);
            await page.keyboard.press('Escape');
        }
        for (const row of records.filter(row => row.owner !== id)) await expect(content).not.toContainText(row.tool);
    }
    await page.goto('./#/mcp-monitor');
    await expect(page.getByRole('main')).toContainText('404');
    expect(mockApi.requests.filter(call => call.path.startsWith('/api/monitor/'))).toEqual([]);
    expect(mockApi.writes()).toEqual([]);
});

test.describe('发现权限', () => {
    test.use({ appPermissions: ['auth:self', 'assessments:read'] });
    test('仅有任务读取权限时可阅读验收资料', async ({ page, mockApi }) => {
        sample(mockApi, 'alpha', 'running');
        const main = await visit(page, 'deep-assessments?id=alpha&tab=findings');
        await main.getByText('样本验收条件').click();
        await expect(page.getByRole('dialog')).toContainText('样本验收条件');
        await expect(page.getByRole('button', { name: '编辑证据关联' })).toHaveCount(0);
        expect(mockApi.calls('GET', base('alpha') + '/vulnerabilities')).toEqual([]);
        expect(mockApi.writes()).toEqual([]);
    });
});

for (const theme of ['light', 'dark']) test.describe(theme, () => {
    test.use({ colorScheme: theme, reducedMotion: 'reduce' });
    for (const layout of ['expanded', 'collapsed', 'mobile']) {
        test('任务详情外观 ' + layout, async ({ page, mockApi }, info) => {
            sample(mockApi, 'alpha', 'running');
            if (layout === 'mobile') await page.setViewportSize({ width: 390, height: 844 });
            const main = await visit(page, 'deep-assessments?id=alpha');
            if (layout === 'collapsed') await page.getByRole('button', { name: '收起菜单' }).click();
            for (const name of tabs.slice(0, 3)) {
                await main.getByRole('tab', { name, exact: true }).click();
                await expect(main.getByText({ 概览: '已保存的结论 alpha', 日志: '整理完成', 发现: '样本验收条件' }[name])).toBeVisible();
                expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
                await screenshot(page, info, [theme, layout, name].join('-'));
            }
            expect(mockApi.writes()).toEqual([]);
        });
    }
});

for (const width of [1440, 390]) {
    for (const theme of ['light', 'dark']) {
        test(`任务详情页签 ${width}px ${theme}`, async ({ page, mockApi }, info) => {
            await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
            await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
            sample(mockApi, 'alpha', 'completed');
            const main = await visit(page, 'deep-assessments?id=alpha');
            await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
            await expect(main.getByText('已保存的结论 alpha')).toBeVisible();
            const list = main.getByRole('tablist');
            await checkUnderline(page, list);
            await screenshot(page, info, `detail-${width}-${theme}`);
            const overview = list.getByRole('tab', { name: '概览' });
            const log = list.getByRole('tab', { name: '日志' });
            await overview.press('ArrowRight');
            await expect(log).toBeFocused();
            await expect(log).toHaveCSS('outline-style', 'solid');
            await expect(log).toHaveCSS('outline-width', '2px');
            await list.screenshot({ path: info.outputPath('keyboard-focus.png'), animations: 'disabled' });
            await expect(overview).toHaveAttribute('aria-selected', 'true');
            await expect(log).toHaveAttribute('aria-selected', 'false');
            await log.press('Enter');
            const panel = main.getByRole('tabpanel', { name: '日志' });
            await expect(panel).toContainText('整理完成');
            await expect(panel).toHaveAttribute('id', await log.getAttribute('aria-controls'));
            await expect(log).toHaveAttribute('aria-selected', 'true');
            await log.press('ArrowLeft');
            await expect(overview).toBeFocused();
            await expect(log).toHaveAttribute('aria-selected', 'true');
            await overview.press('Space');
            await expect(overview).toHaveAttribute('aria-selected', 'true');
            await expect(main.getByRole('tabpanel', { name: '概览' })).toContainText('已保存的结论 alpha');
            expect(mockApi.writes()).toEqual([]);
        });
    }
}
