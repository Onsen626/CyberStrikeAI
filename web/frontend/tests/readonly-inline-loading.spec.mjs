import { expect, label, test, visit } from './fixtures.mjs';

const common = ['/api/auth/validate', '/api/notifications/summary'];
const stamp = '2026-05-02T08:00:00Z';
const chatId = 'library-loading-conversation';
const conversation = { id: chatId, title: '馆藏记录讨论', updatedAt: stamp, createdAt: stamp };
const chatPath = `/api/conversations/${chatId}`;
const note = '这是模拟馆藏记录。';
const monitorPath = '/api/monitor';
const record = { id: 'library-read', toolName: '书目校对记录', status: 'completed', startTime: stamp };
const executionPath = `${monitorPath}/execution/${record.id}`;
const logsPath = '/api/hitl/logs';
const log = { id: 'library-review', toolName: '已校对馆藏目录', status: 'decided', decision: 'approve', decidedBy: 'human', reviewer: 'human', createdAt: stamp };
const logDetailPath = `${logsPath}/${log.id}`;
const loadingName = label('common.loading', '加载中…');

async function intercept(page, mockApi, routes) {
    const allowed = new Set([...common, ...routes]);
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    return allowed;
}

function delayed(mockApi, path, json) {
    let release;
    const ready = new Promise(resolve => { release = resolve; });
    mockApi.respond('GET', path, async () => { await ready; return { json }; });
    return release;
}

const widths = [[1440, 'light', 'no-preference', 'rgb(56, 95, 198)'], [390, 'dark', 'reduce', 'rgb(155, 184, 255)']];

async function inspect(region, loader, width, mode, color, expectedHeight, info, key) {
    await expect(loader).toBeVisible();
    const svg = loader.locator('svg');
    await expect(svg).toBeVisible();
    const geometry = await loader.evaluate(el => {
        const box = el.getBoundingClientRect();
        const graphic = el.querySelector('svg');
        const glyph = graphic.getBoundingClientRect();
        const style = getComputedStyle(el), svgStyle = getComputedStyle(graphic);
        return {
            height: box.height, glyph: [svgStyle.width, svgStyle.height],
            padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
            center: Math.round(Math.abs(glyph.x + glyph.width / 2 - (box.x + box.width / 2))),
            color: svgStyle.color, duration: svgStyle.animationDuration,
            hidden: graphic.getAttribute('aria-hidden')
        };
    });
    await info.attach('loading-layout', { body: JSON.stringify(geometry), contentType: 'application/json' });
    console.log('inline loading layout', key, width, JSON.stringify(geometry));
    expect(geometry).toMatchObject({ height: expectedHeight, glyph: ['20px', '20px'], center: 0, color });
    await expect(loader.locator('a,button,input,[tabindex="0"]')).toHaveCount(0);
    const statuses = await region.getByRole('status', { name: loadingName, exact: true }).count();
    return { geometry, statuses, mode };
}

function check({ geometry, statuses, mode }, mockApi, allowed) {
    expect(mockApi.requests.every(entry => entry.method === 'GET' && allowed.has(entry.path))).toBe(true);
    expect(mockApi.writes()).toEqual([]);
    expect(statuses).toBe(1);
    expect(geometry.hidden).toBe('true');
    expect(geometry.duration).toBe(mode === 'reduce' ? '0s' : '0.6s');
}

test.describe('history load', () => {
    test.use({ appPermissions: ['auth:self', 'chat:read'] });
    for (const [width, theme, motion, color] of widths) {
        test(`${width}px: history exposes one loading status and then reveals the message`, async ({ page, mockApi }, info) => {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
            const allowed = await intercept(page, mockApi, ['/api/conversations', chatPath, `${chatPath}/plan-tasks`, '/api/projects']);
            mockApi.respond('GET', '/api/conversations', { json: { conversations: [conversation], total: 1 } });
            mockApi.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
            mockApi.respond('GET', `${chatPath}/plan-tasks`, { json: { tasks: [], total: 0, completed: 0, running: false } });
            const release = delayed(mockApi, chatPath, { ...conversation, messages: [{ id: 'catalog-note', role: 'assistant', content: note }] });
            await page.goto(`/static/app/#/chat?conversation=${chatId}`);
            const main = page.locator('#main-content');
            const loader = main.locator('.chat-loading');
            let observation;
            try {
                observation = await inspect(main, loader, width, motion, color, 68, info, 'chat');
                await expect(main.getByText(note, { exact: true })).toHaveCount(0);
            } finally { release(); }
            await expect(main.getByText(note, { exact: true })).toBeVisible();
            await expect(loader).toHaveCount(0);
            await expect(page).toHaveURL(url => url.hash === `#/chat?conversation=${chatId}`);
            check(observation, mockApi, allowed);
        });
    }
});

for (const config of [
    {
        key: 'monitor', permissions: ['mcp:read', 'monitor:read'], route: 'mcp-monitor?source=library',
        queries: [monitorPath, `${monitorPath}/stats`, `${monitorPath}/calls-timeline`, executionPath],
        mockList(mockApi) {
            mockApi.respond('GET', monitorPath, { json: { executions: [record], total: 1 } });
            mockApi.respond('GET', `${monitorPath}/stats`, { json: { summary: {}, topTools: [] } });
            mockApi.respond('GET', `${monitorPath}/calls-timeline`, { json: { summary: {}, points: [] } });
        }, detailPath: executionPath, response: record, loader: '.mcp-monitor-detail-loading',
        action: label('mcpMonitor.viewDetail', '查看详情')
    },
    {
        key: 'logs', permissions: ['hitl:read'], route: 'hitl?tab=logs&source=library',
        queries: [logsPath, logDetailPath], mockList(mockApi) {
            mockApi.respond('GET', logsPath, { json: { items: [log], total: 1, retentionDays: 30 } });
        }, detailPath: logDetailPath, response: log, loader: '.hitl-panel-loading',
        action: label('common.view', '查看')
    }
]) {
    test.describe(`${config.key} detail load`, () => {
        test.use({ appPermissions: ['auth:self', ...config.permissions] });
        for (const [width, theme, motion, color] of widths) {
            test(`${width}px: pending detail preserves focus and exposes one loading status`, async ({ page, mockApi }, info) => {
                await page.setViewportSize({ width, height: 900 });
                await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
                const allowed = await intercept(page, mockApi, config.queries);
                config.mockList(mockApi);
                const release = delayed(mockApi, config.detailPath, config.response);
                const main = await visit(page, config.route);
                const trigger = main.getByRole('button', { name: config.action, exact: true });
                const panel = page.getByRole('dialog');
                const loader = panel.locator(config.loader);
                let observation;
                try {
                    await trigger.press('Enter');
                    observation = await inspect(panel, loader, width, motion, color, 116, info, config.key);
                    await expect(trigger).toBeFocused();
                    await expect(panel.locator('dl')).toHaveCount(0);
                } finally { release(); }
                await expect(panel.locator('dl').getByText(config.response.toolName, { exact: true })).toBeVisible();
                await expect(loader).toHaveCount(0);
                await expect(trigger).toBeFocused();
                await expect(panel.getByRole('button', { name: '终止', exact: true })).toHaveCount(0);
                check(observation, mockApi, allowed);
            });
        }
    });
}
