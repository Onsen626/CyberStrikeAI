import { expect, label, test } from './fixtures.mjs';

const entries = [
    ['MCP 工具', '1,234', '#/mcp-management'],
    ['知识条目', '0', '#/knowledge-management'],
    ['技能', '—', '#/skills-management'],
    ['角色', '0', '#/roles-management'],
    ['智能体', '2', '#/agents-management'],
    ['WebShell 连接', '0', '#/webshell'],
    ['C2 监听器', '0', '#/c2-listeners'],
    ['C2 会话', '1', '#/c2-sessions']
];

const reads = {
    '/api/agent-loop/tasks': { tasks: [] },
    '/api/vulnerabilities/stats': {},
    '/api/vulnerabilities': { vulnerabilities: [] },
    '/api/batch-tasks': { queues: [] },
    '/api/monitor/stats': { summary: {}, topTools: [] },
    '/api/usage/tokens': {},
    '/api/knowledge/stats': { total_items: 0 },
    '/api/skills/stats': {},
    '/api/roles': { roles: [] },
    '/api/multi-agent/markdown-agents': { agents: [{ name: '馆藏整理' }, { name: '版本登记' }] },
    '/api/hitl/pending': { items: [] },
    '/api/external-mcp/stats': {},
    '/api/webshell/connections': { connections: [] },
    '/api/c2/listeners': { listeners: [] },
    '/api/c2/sessions': { items: [{ id: 'fictional-library-catalog-session' }] },
    '/api/projects/dashboard-summary': { projects: [], recent_facts: [] },
    '/api/config/tools': { total: 1234 }
};

const allowed = new Set([...Object.keys(reads), '/api/auth/validate', '/api/notifications/summary']);
const destinations = page => page.evaluate(() => window.interceptedCapabilityDestinations);
test.use({ appPermissions: ['auth:self', 'dashboard:read'] });

async function openDashboard(page, mockApi, waiting) {
    await page.addInitScript(() => {
        window.interceptedCapabilityDestinations = [];
        for (const method of ['pushState', 'replaceState']) {
            const original = history[method];
            history[method] = function (state, title, url) {
                if (url != null) {
                    const target = new URL(String(url), location.href);
                    if (target.hash.startsWith('#/') && target.hash !== '#/dashboard') {
                        window.interceptedCapabilityDestinations.push(target.hash);
                        return;
                    }
                }
                return original.apply(this, arguments);
            };
        }
    });
    await page.route('**/*', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!(pathname === '/api' || pathname.startsWith('/api/')) || allowed.has(pathname))) {
            return route.fallback();
        }
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    for (const [path, json] of Object.entries(reads)) mockApi.respond('GET', path, { json });
    mockApi.respond('GET', '/api/config/tools', async () => {
        await waiting;
        return { json: reads['/api/config/tools'] };
    });
    await page.goto('/static/app/#/dashboard');
    return page.locator('#main-content .cs-section-card').filter({
        has: page.getByText(label('dashboard.capability', '能力与运行态'), { exact: true })
    });
}

function measure(el) {
    const css = getComputedStyle(el);
    const { x, y, width, height } = el.getBoundingClientRect();
    const card = el.closest('.cs-section-card').getBoundingClientRect();
    return {
        box: [x - card.x, y - card.y, width, height].map(value => Math.round(value * 100) / 100),
        font: [css.fontSize, css.lineHeight, css.fontWeight, css.color],
        padding: css.padding, border: css.borderBottomWidth, radius: css.borderRadius,
        background: css.backgroundColor, numbers: css.fontVariantNumeric,
        outline: css.outlineStyle === 'none' ? null : [css.outlineStyle, css.outlineWidth, css.outlineColor, css.outlineOffset]
    };
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: capability rows retain loading, values, keyboard order and intercepted addresses`, async ({ page, mockApi }, testInfo) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        let release;
        const waiting = new Promise(resolve => { release = resolve; });
        const card = await openDashboard(page, mockApi, waiting);
        const items = card.getByRole('listitem');
        const buttons = card.getByRole('list').getByRole('button');
        const first = buttons.nth(0);
        const desktop = width === 1440;
        const buttonFont = ['14px', '20px', '600', desktop ? 'rgb(54, 52, 60)' : 'rgb(228, 228, 231)'];
        const valueFont = [desktop ? '20px' : '18px', '20px', '600', desktop ? 'rgb(24, 23, 27)' : 'rgb(255, 255, 255)'];
        const focus = ['solid', '2px', theme === 'dark' ? 'rgb(167, 101, 247)' : 'rgb(102, 1, 229)', '3px'];
        try {
            await expect(items).toHaveCount(8);
            await expect(buttons).toHaveCount(8);
            for (const [index, [name]] of entries.entries()) {
                await expect(buttons.nth(index).getByText(name, { exact: true })).toBeVisible();
                await expect(buttons.nth(index).getByText('…', { exact: true })).toBeVisible();
                await expect(buttons.nth(index)).toBeEnabled();
            }
            await page.evaluate(() => document.fonts.ready);
            const pendingButton = await first.evaluate(measure);
            await first.focus();
            await page.keyboard.press('Tab');
            await expect(buttons.nth(1)).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(first).toBeFocused();
            const pendingValue = await first.getByText('…', { exact: true }).evaluate(measure);
            const pendingFocus = (await first.evaluate(measure)).outline;
            expect(pendingButton.font).toEqual(buttonFont);
            expect(pendingButton.box[3]).toBe(48);
            expect(pendingValue.font).toEqual(valueFont);
            expect(pendingFocus).toEqual(focus);
            console.log('capability pending', width, JSON.stringify({ button: pendingButton, value: pendingValue, outline: pendingFocus }));
        } finally {
            release();
        }

        for (const [index, [name, value]] of entries.entries()) {
            await expect(buttons.nth(index)).toHaveAccessibleName(`${name} ${value}`);
            await expect(buttons.nth(index).getByText(value, { exact: true })).toBeVisible();
        }
        await expect(first).toBeFocused();
        const layout = await Promise.all([
            card.getByRole('list').evaluate(measure),
            items.evaluateAll((els) => els.map(el => {
                const { x, y, width, height } = el.getBoundingClientRect();
                const card = el.closest('.cs-section-card').getBoundingClientRect();
                return {
                    box: [x - card.x, y - card.y, width, height].map(value => Math.round(value * 100) / 100),
                    border: getComputedStyle(el).borderBottomWidth
                };
            })),
            first.evaluate(measure),
            first.getByText(entries[0][0], { exact: true }).evaluate(measure),
            first.getByText(entries[0][1], { exact: true }).evaluate(measure)
        ]);
        console.log('capability layout', width, JSON.stringify(layout));
        console.log('capability focus', width, JSON.stringify(layout[2].outline));
        expect(layout[0].box.slice(2)).toEqual([desktop ? 351.09 : 324, 228]);
        expect(layout[1].map(row => row.border)).toEqual(['1px', '1px', '1px', '1px', '1px', '1px', '0px', '0px']);
        expect(layout[1].map(row => row.box[3])).toEqual(Array(8).fill(57));
        expect(layout[1][0].box[1]).toBe(layout[1][1].box[1]);
        expect(layout[1][0].box[0]).toBe(layout[1][2].box[0]);
        expect(layout[1][1].box[0]).toBeGreaterThan(layout[1][0].box[0]);
        expect(layout[2]).toMatchObject({ font: buttonFont, padding: '8px 0px', radius: '6px', outline: focus });
        expect(layout[2].box.slice(2)).toEqual([desktop ? 165.55 : 154, 48]);
        expect(layout[3].font).toEqual(buttonFont);
        expect(layout[4]).toMatchObject({ font: valueFont, numbers: 'tabular-nums' });
        const lastButton = await buttons.last().evaluate(measure);
        expect(lastButton.box[1] - layout[1].at(-1).box[1]).toBeCloseTo(4.5, 2);
        console.log('capability last button', width, JSON.stringify(lastButton.box));

        await card.screenshot({ path: testInfo.outputPath('capability-card.png') });
        const requestedBefore = mockApi.requests.length;
        const hashes = [];
        for (const [index, [, , hash]] of entries.entries()) {
            const button = buttons.nth(index);
            await expect(button).toBeFocused();
            await page.keyboard.press(index % 2 === 0 ? 'Enter' : 'Space');
            hashes.push(hash);
            await expect.poll(() => destinations(page)).toEqual(hashes);
            if (index < entries.length - 1) await page.keyboard.press('Tab');
        }
        await page.keyboard.press('Shift+Tab');
        await expect(buttons.nth(entries.length - 2)).toBeFocused();
        await first.click();
        hashes.push(entries[0][2]);
        await expect.poll(() => destinations(page)).toEqual(hashes);
        console.log('capability targets', width, JSON.stringify(hashes));
        expect(mockApi.requests).toHaveLength(requestedBefore);
        expect(mockApi.requests.filter(req => req.method !== 'GET' || !allowed.has(req.path))).toEqual([]);
        expect(mockApi.writes()).toEqual([]);
        for (const [path, query] of [['/api/config/tools', '?page=1&page_size=1&include_external=false'], ['/api/c2/sessions', '?limit=200']]) {
            const calls = mockApi.calls('GET', path);
            expect(calls.length).toBeGreaterThan(0);
            expect([...new Set(calls.map(call => call.query))]).toEqual([query]);
        }
        await expect(page).toHaveURL(/#\/dashboard$/);
    });
}
