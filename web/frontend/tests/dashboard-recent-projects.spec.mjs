import { expect, label, test } from './fixtures.mjs';

const overview = '/api/projects/dashboard-summary';
const book = {
    id: 'catalog branch/河岸&藏书',
    name: '河岸图书馆跨馆藏书目编纂及版本对照阅读计划'.repeat(4),
    status: 'active',
    updated_at: '2026-11-01T08:00:00Z'
};
const projects = [
    book,
    { id: 'unnamed-book' },
    ...Array.from({ length: 5 }, (_, index) => ({ id: `volume-${index}`, name: `馆藏目录第 ${index + 1} 册`, status: 'active' }))
];
const supplemental = {
    '/api/agent-loop/tasks': { tasks: [] },
    '/api/vulnerabilities/stats': {},
    '/api/vulnerabilities': { vulnerabilities: [] },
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
const allowed = new Set([...Object.keys(supplemental), overview, '/api/auth/validate', '/api/notifications/summary']);
const totals = { active_projects: 7, total_facts: 0 };

test.use({ appPermissions: ['auth:self', 'dashboard:read', 'project:read'] });

async function openDashboard(page, mockApi, fixture, width, theme) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: width === 390 ? 'reduce' : 'no-preference' });
    await page.addInitScript(() => {
        window.interceptedDashboardDestinations = [];
        for (const method of ['pushState', 'replaceState']) {
            const original = history[method];
            history[method] = function (state, title, url) {
                if (url != null) {
                    const target = new URL(String(url), location.href);
                    if (/^#\/(projects|chat)(?:[/?]|$)/.test(target.hash)) {
                        window.interceptedDashboardDestinations.push(target.hash);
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
    mockApi.respond('GET', overview, fixture);
    await page.goto('/static/app/#/dashboard');
    const main = page.locator('#main-content');
    await expect(main).toBeVisible();
    return main.locator('.cs-section-card').filter({
        has: page.getByText(label('dashboard.projects', '项目概览'), { exact: true })
    });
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
        padding: css.padding, border: css.borderBottomWidth,
        outline: css.outlineStyle === 'none' ? null : [css.outlineStyle, css.outlineWidth, css.outlineColor, css.outlineOffset]
    };
}

test.afterEach(async ({ page, mockApi }) => {
    expect(mockApi.requests.filter(req => req.method !== 'GET' || !allowed.has(req.path))).toEqual([]);
    expect(mockApi.writes()).toEqual([]);
    for (const call of mockApi.calls('GET', overview)) expect(call.query).toBe('?fact_limit=8');
    await expect(page).toHaveURL(/#\/dashboard$/);
});

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: summary loading preserves appearance and refresh interaction`, async ({ page, mockApi }) => {
        let wait, release;
        const hold = () => { wait = new Promise(resolve => { release = resolve; }); };
        hold();
        const card = await openDashboard(page, mockApi, async () => {
            await wait;
            return { json: { totals, projects, recent_facts: [] } };
        }, width, theme);
        const main = page.locator('#main-content');
        const status = main.getByRole('status').filter({ hasText: label('common.loading', '加载中…') });
        const observations = {};
        try {
            await expect(card.getByText('正在加载数据', { exact: true })).toBeVisible();
            const feeds = main.locator('.dashboard-summary-feed');
            await expect(feeds).toHaveCount(4);
            observations.layout = await feeds.evaluateAll(items => items.map(feed => {
                const icon = feed.querySelector('svg');
                const placeholder = feed.querySelector('.dashboard-summary-empty');
                const box = placeholder.getBoundingClientRect(), glyph = icon.getBoundingClientRect();
                const style = getComputedStyle(icon);
                return {
                    size: [style.width, style.height],
                    distance: Math.round(Math.hypot(glyph.x + glyph.width / 2 - box.x - box.width / 2,
                        glyph.y + glyph.height / 2 - box.y - box.height / 2)),
                    color: style.color, duration: style.animationDuration, hidden: icon.getAttribute('aria-hidden'),
                    textOpacity: getComputedStyle(placeholder.parentElement).opacity,
                    height: Math.round(box.height * 100) / 100
                };
            }));
            observations.firstStatus = await status.count();
            console.log('summary loading metrics', width, JSON.stringify(observations.layout));
        } finally { release(); }
        const record = card.getByRole('button', { name: book.name, exact: true });
        const busy = main.locator('.dashboard-page');
        await expect(record).toBeVisible();
        await expect(busy).toHaveAttribute('aria-busy', 'false');
        await expect(status).toHaveCount(0);
        const reads = mockApi.calls('GET', overview).length;
        hold();
        try {
            await main.getByRole('button', { name: label('common.refresh', '刷新'), exact: true }).click();
            await expect(busy).toHaveAttribute('aria-busy', 'true');
            observations.refreshStatus = await status.count();
            await expect(record).toBeVisible();
            await record.scrollIntoViewIfNeeded();
            const rect = await record.boundingBox();
            await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
            expect(await page.evaluate(() => window.interceptedDashboardDestinations)).toEqual([]);
            await record.press('Enter');
            await expect.poll(() => page.evaluate(() => window.interceptedDashboardDestinations))
                .toEqual(['#/projects?id=' + encodeURIComponent(book.id)]);
            await expect(record).toBeFocused();
        } finally { release(); }
        await expect(busy).toHaveAttribute('aria-busy', 'false');
        await expect(record).toBeFocused();
        await expect(status).toHaveCount(0);
        expect(mockApi.calls('GET', overview)).toHaveLength(reads + 1);
        for (const metrics of observations.layout) {
            expect(metrics).toMatchObject({
                size: ['32px', '32px'], distance: 0, height: 130.39, textOpacity: '0.5', hidden: 'true',
                color: theme === 'dark' ? 'rgb(167, 101, 247)' : 'rgb(102, 1, 229)'
            });
        }
        expect([observations.firstStatus, observations.refreshStatus]).toEqual([1, 1]);
        expect(observations.layout.map(metrics => metrics.duration)).toEqual(Array(4).fill(width === 390 ? '0s' : '0.6s'));
    });
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: project list wraps names and preserves the key-triggered destination without navigating`, async ({ page, mockApi }) => {
        let release;
        const pending = new Promise(resolve => { release = resolve; });
        const card = await openDashboard(page, mockApi, async () => {
            await pending;
            return { json: { totals, projects, recent_facts: [] } };
        }, width, theme);
        try {
            await expect(card.getByText('正在加载数据', { exact: true })).toBeVisible();
            await expect(card.getByText('正在读取最新记录，请稍候。', { exact: true })).toBeVisible();
        } finally { release(); }

        const list = card.getByRole('list');
        const listRows = list.getByRole('listitem');
        await expect(listRows).toHaveCount(6);
        await expect(card.getByRole('button', { name: projects[6].name, exact: true })).toHaveCount(0);
        const first = listRows.first();
        const name = first.getByRole('button', { name: book.name, exact: true });
        const fallback = listRows.nth(1).getByRole('button', { name: '未命名项目', exact: true });
        const time = new Date(book.updated_at).toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' });
        const description = first.getByText(`active · ${time}`, { exact: true });
        await expect(description).toBeVisible();
        await expect(listRows.nth(1).getByText('— · —', { exact: true })).toBeVisible();
        await expect(name).toBeVisible();
        const metrics = await Promise.all([list, first, listRows.nth(1), name, description].map(item => item.evaluate(measure)));
        console.log('project list metrics', width, JSON.stringify(metrics));
        const isDesktop = width === 1440;
        expect(metrics.map(item => item.box)).toEqual(isDesktop
            ? [[351.09, 520.13], [351.09, 130.19], [351.09, 78.19], [351.09, 80], [351.09, 19.19]]
            : [[324, 600.13], [324, 130.19], [324, 94.19], [324, 80], [324, 19.19]]);
        expect(metrics[3].lines).toBe(4);
        expect(metrics[4].text).toEqual(['12px', '19.2px', '400', isDesktop ? 'rgb(89, 86, 96)' : 'rgb(161, 161, 170)']);
        const reads = mockApi.requests.length;

        await name.focus();
        await name.press('Tab');
        await expect(fallback).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(name).toBeFocused();
        await expect.poll(async () => (await name.evaluate(measure)).outline).toEqual([
            'solid', '2px', theme === 'dark' ? 'rgb(167, 101, 247)' : 'rgb(102, 1, 229)', '3px'
        ]);
        console.log('project focus metrics', width, JSON.stringify(await name.evaluate(measure)));
        const target = '#/projects?id=' + encodeURIComponent(book.id);
        await name.press('Enter');
        await expect.poll(() => page.evaluate(() => window.interceptedDashboardDestinations)).toEqual([target]);
        await name.press('Space');
        await expect.poll(() => page.evaluate(() => window.interceptedDashboardDestinations)).toEqual([target, target]);
        await expect(name).toBeFocused();
        expect(mockApi.requests).toHaveLength(reads);
    });
}

for (const [width, theme, fixture, title, description] of [
    [1440, 'light', { json: { totals, projects: [], recent_facts: [] } }, '暂无项目', '创建项目后，在这里跟进项目进展。'],
    [390, 'dark', { json: { totals, projects: [], recent_facts: [] } }, '暂无项目', '创建项目后，在这里跟进项目进展。'],
    [390, 'dark', { json: { totals, recent_facts: [] } }, '在项目中继续工作', '当前摘要提供项目与事实统计，完整列表请查看全部项目。'],
    [1440, 'light', { status: 503, json: { error: '馆藏摘要暂未返回' } }, '数据暂不可用', '未能取得数据，请稍后刷新重试。']
]) {
    test(`${width}px ${theme}: project summary displays ${title}`, async ({ page, mockApi }) => {
        const card = await openDashboard(page, mockApi, fixture, width, theme);
        const heading = card.getByText(title, { exact: true });
        const note = card.getByText(description, { exact: true });
        await expect(heading).toBeVisible();
        await expect(note).toBeVisible();
        await expect(card.getByRole('list')).toHaveCount(0);
        const empty = card.locator('.dashboard-summary-empty');
        const metrics = await Promise.all([empty, heading, note].map(el => el.evaluate(measure)));
        console.log('project empty metrics', width, title, JSON.stringify(metrics));
        expect(metrics[0].box).toEqual([width === 1440 ? 351.09 : 324, 130.39]);
        expect(metrics[1].text.slice(0, 3)).toEqual(['14px', '22px', '400']);
        expect(metrics[2].text.slice(0, 3)).toEqual(['12px', '20.4px', '400']);
    });
}
