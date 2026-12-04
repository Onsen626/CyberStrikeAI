import { expect, label, test } from './fixtures.mjs';

const findings = '/api/vulnerabilities';
const overview = '/api/projects/dashboard-summary';
const longFinding = '馆藏登记记录中的年卷编号与读者目录标识核对'.repeat(4);
const longFact = '河岸馆藏跨版本登记条目与地方书目索引完整核对'.repeat(4);
const projectId = 'catalog division/河岸&版本';
const findingId = 'book record/馆藏&编号';
const findingRows = [
    { id: findingId, title: longFinding, host: '馆藏借阅目录', severity: 'low' },
    { id: 'book-no-title' }
];
const facts = [
    { id: 'catalog-fact', title: longFact, project_name: '河岸图书馆', status: '已登记', project_id: projectId },
    { id: 'another-catalog-fact', summary: '缺页待登记', projectName: '社区馆藏', project_id: 'second-catalog' },
    { id: 'catalog-no-fields' }
];
const supplemental = {
    '/api/agent-loop/tasks': { tasks: [] },
    '/api/vulnerabilities/stats': {},
    '/api/batch-tasks': { queues: [] },
    '/api/monitor/stats': { summary: {}, topTools: [] },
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
    '/api/config/tools': {}
};
const allowed = new Set([...Object.keys(supplemental), findings, overview, '/api/auth/validate', '/api/notifications/summary']);
const redirects = page => page.evaluate(() => window.interceptedRecordDestinations);
test.use({ appPermissions: ['auth:self', 'dashboard:read', 'project:read', 'vulnerability:read'] });

async function openDashboard(page, mockApi, { factResponse, findingResponse }, width, theme) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.addInitScript(() => {
        window.interceptedRecordDestinations = [];
        for (const method of ['pushState', 'replaceState']) {
            const original = history[method];
            history[method] = function (state, title, url) {
                if (url != null) {
                    const target = new URL(String(url), location.href);
                    if (/^#\/(vulnerabilities|projects|chat)(?:[/?]|$)/.test(target.hash)) {
                        window.interceptedRecordDestinations.push(target.hash);
                        return;
                    }
                }
                return original.apply(this, arguments);
            };
        }
    });
    await page.route('**/*', route => {
        const request = route.request(), { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    for (const [pathname, json] of Object.entries(supplemental)) mockApi.respond('GET', pathname, { json });
    mockApi.respond('GET', findings, findingResponse);
    mockApi.respond('GET', overview, factResponse);
    await page.goto('/static/app/#/dashboard');
    const main = page.locator('#main-content');
    const findingCard = main.locator('.cs-section-card').filter({
        has: page.getByText(label('dashboard.recentVulns', '最近漏洞'), { exact: true })
    });
    return { findingCard, factCard: main.locator('.dashboard-facts-card') };
}

function measure(el) {
    const css = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const lines = new Set();
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        if (!text.textContent.trim()) continue;
        range.selectNodeContents(text);
        for (const fragment of range.getClientRects()) lines.add(Math.round(fragment.y));
    }
    return {
        box: [rect.width, rect.height].map(n => Math.round(n * 100) / 100),
        lines: lines.size,
        text: [css.fontSize, css.lineHeight, css.fontWeight, css.color],
        padding: css.padding, border: css.borderBottomWidth, background: css.backgroundColor, radius: css.borderRadius,
        outline: css.outlineStyle === 'none' ? null : [css.outlineStyle, css.outlineWidth, css.outlineColor, css.outlineOffset]
    };
}

test.afterEach(async ({ page, mockApi }) => {
    expect(mockApi.requests.filter(req => req.method !== 'GET' || !allowed.has(req.path))).toEqual([]);
    expect(mockApi.writes()).toEqual([]);
    for (const [path, query] of [[findings, '?limit=8&page=1'], [overview, '?fact_limit=8']]) {
        const calls = mockApi.calls('GET', path);
        expect(calls.length).toBeGreaterThan(0);
        expect([...new Set(calls.map(call => call.query))]).toEqual([query]);
    }
    await expect(page).toHaveURL(/#\/dashboard$/);
});

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: directory header buttons navigate once per activation`, async ({ page, mockApi }) => {
        const { findingCard } = await openDashboard(page, mockApi, {
            factResponse: { json: { projects: [], recent_facts: [] } },
            findingResponse: { json: { vulnerabilities: [] } }
        }, width, theme);
        const projectCard = page.locator('.cs-section-card').filter({
            has: page.getByText(label('dashboard.projects', '项目概览'), { exact: true })
        });
        const expected = [];
        for (const [card, name, hash] of [[findingCard, '查看全部', '#/vulnerabilities'], [projectCard, '全部项目', '#/projects']]) {
            const button = card.getByRole('button', { name: name + ' arrow_right', exact: true });
            await expect(button).toBeVisible();
            const layout = await button.evaluate(el => {
                const box = el.getBoundingClientRect(), icon = el.querySelector('svg').getBoundingClientRect();
                const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
                const range = document.createRange();
                range.selectNodeContents(text);
                const label = range.getBoundingClientRect();
                return [box.height, label.left - box.left, icon.left - label.right, icon.width, icon.height,
                    box.right - icon.right, (icon.top + icon.height / 2) - (box.top + box.height / 2)];
            });
            expect(layout).toEqual([24, 12, 8, 16, 16, 12, 0]);
            await expect(button).toHaveCSS('font-size', '14px');
            await expect(button).toHaveCSS('font-weight', '600');
            await expect(button).toHaveCSS('color', theme === 'light' ? 'rgb(124, 58, 237)' : 'rgb(255, 255, 255)');
            await button.focus();
            await page.keyboard.press('Tab');
            await page.keyboard.press('Shift+Tab');
            await expect(button).toBeFocused();
            for (const action of ['Enter', 'Space', 'click']) {
                if (action === 'click') await button.click(); else await page.keyboard.press(action);
                expected.push(hash);
                expect(await redirects(page)).toEqual(expected);
            }
            await expect(button).toHaveClass(/cs-fluid-control/);
        }
    });

    test(`${width}px ${theme}: dashboard records preserve wrapping, focus and intercepted destinations`, async ({ page, mockApi }) => {
        let release;
        const pending = new Promise(resolve => { release = resolve; });
        const { findingCard, factCard } = await openDashboard(page, mockApi, {
            factResponse: { json: { projects: [], recent_facts: facts } },
            findingResponse: async () => { await pending; return { json: { vulnerabilities: findingRows } }; }
        }, width, theme);
        try {
            for (const card of [findingCard, factCard]) await expect(card.getByText('正在加载数据', { exact: true })).toBeVisible();
        } finally { release(); }
        const findingList = findingCard.getByRole('list');
        const factList = factCard.getByRole('list');
        const fRows = findingList.getByRole('listitem');
        const factRows = factList.getByRole('listitem');
        await expect(fRows).toHaveCount(2);
        await expect(factRows).toHaveCount(3);
        const finding = fRows.first().getByRole('button', { name: longFinding, exact: true });
        const unnamed = fRows.nth(1).getByRole('button', { name: '未命名漏洞', exact: true });
        const factTitle = factRows.first().getByText(longFact, { exact: true });
        const related = factRows.first().getByRole('button', { name: '查看所属项目', exact: true });
        const relatedSecond = factRows.nth(1).getByRole('button', { name: '查看所属项目', exact: true });
        await expect(fRows.first().getByText('馆藏借阅目录 · —', { exact: true })).toBeVisible();
        await expect(fRows.nth(1).getByText('— · —', { exact: true })).toBeVisible();
        await expect(factRows.first().getByText('已登记', { exact: true })).toBeVisible();
        await expect(factRows.nth(1).getByText('缺页待登记', { exact: true })).toBeVisible();
        await expect(factRows.nth(2).getByText('事实', { exact: true })).toBeVisible();
        await expect(factRows.nth(2).getByRole('button')).toHaveCount(0);

        const findingMetrics = await Promise.all([
            findingList, fRows.first(), fRows.nth(1), finding, fRows.first().getByText('馆藏借阅目录 · —', { exact: true })
        ].map(el => el.evaluate(measure)));
        const factMetrics = await Promise.all([
            factList, factRows.first(), factRows.nth(1), factRows.nth(2), factTitle, related,
            factRows.first().getByText('河岸图书馆', { exact: true })
        ].map(el => el.evaluate(measure)));
        console.log('finding layout', width, JSON.stringify(findingMetrics));
        console.log('fact layout', width, JSON.stringify(factMetrics));
        const desktop = width === 1440;
        expect(findingMetrics.map(metric => metric.box)).toEqual(desktop
            ? [[704.89, 167.38], [704.89, 90.19], [704.89, 77.19], [654.89, 40], [654.89, 19.19]]
            : [[324, 243.38], [324, 150.19], [324, 93.19], [274, 100], [274, 19.19]]);
        const titleLineHeight = await factTitle.evaluate(el => {
            const range = document.createRange();
            range.selectNodeContents(el.firstChild);
            const fragments = [...range.getClientRects()];
            return Math.round(fragments[0].height);
        });
        expect(factMetrics.map(metric => metric.box)).toEqual(desktop
            ? [[1118, 222.38], [553, 135.19], [553, 135.19], [553, 75.19], [406, 3 * 20 + titleLineHeight], [32, 32], [415, 19.19]]
            : [[324, 369.56], [324, 195.19], [324, 75.19], [324, 75.19], [182, 6 * 20 + titleLineHeight], [32, 32], [186, 19.19]]);
        expect(findingMetrics[3].lines).toBe(desktop ? 2 : 5);
        expect(factMetrics[4].lines).toBe(desktop ? 4 : 7);
        const labelColor = desktop ? 'rgb(102, 1, 229)' : 'rgb(255, 255, 255)';
        const bodyColor = desktop ? 'rgb(24, 23, 27)' : 'rgb(255, 255, 255)';
        const metaColor = desktop ? 'rgb(89, 86, 96)' : 'rgb(161, 161, 170)';
        for (const button of [findingMetrics[3], factMetrics[5]]) {
            expect(button.text).toEqual(['14px', '20px', '600', labelColor]);
            expect(button.radius).toBe('6px');
        }
        expect(factMetrics[4].text).toEqual(['14px', '20px', '600', bodyColor]);
        for (const meta of [findingMetrics[4], factMetrics[6]]) {
            expect(meta.text).toEqual(['12px', '19.2px', '400', metaColor]);
        }
        expect(findingMetrics.slice(1, 3).map(row => row.border)).toEqual(['1px', '0px']);
        expect(factMetrics[1]).toMatchObject({
            border: '1px', padding: '14px 16px', radius: '8px',
            background: desktop ? 'rgb(233, 231, 238)' : 'rgb(47, 45, 54)'
        });
        const calls = mockApi.requests.length;
        const targets = [];

        for (const [kind, button, nextButton, url] of [
            ['finding', finding, unnamed, '#/vulnerabilities?id=' + encodeURIComponent(findingId)],
            ['fact', related, relatedSecond, '#/projects?id=' + encodeURIComponent(projectId)]
        ]) {
            await button.focus();
            await button.press('Tab');
            await expect(nextButton).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(button).toBeFocused();
            await expect.poll(async () => (await button.evaluate(measure)).outline).toEqual([
                'solid', '2px', theme === 'dark' ? 'rgb(192, 192, 200)' : 'rgb(63, 63, 70)', '3px'
            ]);
            console.log('record focus', width, kind, JSON.stringify(await button.evaluate(measure)));
            for (const key of ['Enter', 'Space']) {
                await button.press(key);
                targets.push(url);
                await expect.poll(() => redirects(page)).toEqual(targets);
            }
            await expect(button).toBeFocused();
            await button.click();
            targets.push(url);
            await expect.poll(() => redirects(page)).toEqual(targets);
        }
        expect(mockApi.requests).toHaveLength(calls);
    });
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) for (const failed of [false, true]) {
    test(`${width}px ${theme}: displays ${failed ? 'read failure' : 'empty results'} for both feeds`, async ({ page, mockApi }) => {
        const failure = { status: 503, json: { error: '馆藏登记暂未返回' } };
        const { findingCard, factCard } = await openDashboard(page, mockApi, {
            factResponse: failed ? failure : { json: { projects: [], recent_facts: [] } },
            findingResponse: failed ? failure : { json: { vulnerabilities: [] } }
        }, width, theme);
        for (const [kind, card, emptyTitle, emptyNote] of [
            ['finding', findingCard, '暂无漏洞记录', '测评发现的漏洞会汇集到这里，便于跟进与复核。'],
            ['fact', factCard, '暂无近期事实', '项目沉淀的事实与证据将在这里展示。']
        ]) {
            const title = card.getByText(failed ? '数据暂不可用' : emptyTitle, { exact: true });
            const note = card.getByText(failed ? '未能取得数据，请稍后刷新重试。' : emptyNote, { exact: true });
            await expect(title).toBeVisible();
            await expect(note).toBeVisible();
            await expect(card.getByRole('listitem')).toHaveCount(0);
            const empty = title.locator('xpath=../..');
            const metrics = await Promise.all([empty, title, note].map(el => el.evaluate(measure)));
            console.log('record empty', width, kind, failed, JSON.stringify(metrics));
            expect(metrics[0].box).toEqual([width === 390 ? 324 : kind === 'finding' ? 704.89 : 1118, 130.39]);
            expect(metrics[1].text).toEqual(['14px', '22px', '400', width === 390 ? 'rgb(255, 255, 255)' : 'rgb(24, 23, 27)']);
            expect(metrics[2].text).toEqual(['12px', '20.4px', '400', width === 390 ? 'rgb(228, 228, 231)' : 'rgb(54, 52, 60)']);
        }
        expect(await redirects(page)).toEqual([]);
    });
}

for (const [width, theme, failedFindings] of [[1440, 'light', true], [390, 'dark', false]]) {
    test(`${width}px ${theme}: one feed can fail while the other displays records`, async ({ page, mockApi }) => {
        const failure = { status: 503, json: { error: '馆藏登记暂未返回' } };
        const { findingCard, factCard } = await openDashboard(page, mockApi, {
            findingResponse: failedFindings ? failure : { json: { vulnerabilities: findingRows } },
            factResponse: failedFindings ? { json: { projects: [], recent_facts: facts } } : failure
        }, width, theme);
        const failedCard = failedFindings ? findingCard : factCard;
        const otherCard = failedFindings ? factCard : findingCard;
        await expect(failedCard.getByText('数据暂不可用', { exact: true })).toBeVisible();
        await expect(failedCard.getByRole('listitem')).toHaveCount(0);
        await expect(otherCard.getByRole('listitem')).toHaveCount(failedFindings ? 3 : 2);
        expect(await redirects(page)).toEqual([]);
    });
}
