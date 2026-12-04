import { expect, label, test, visit } from './fixtures.mjs';

const record = { id: 'library-tabs', name: '城市图书馆馆藏', description: '虚构馆藏目录', status: 'active' };
const discussion = '馆藏读书会目录';
const project = `/api/projects/${record.id}`;
const facts = `${project}/facts`;
const conversations = `${project}/conversations`;
const graph = `${project}/fact-graph`;
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects',
    '/api/projects/dashboard-summary', project, `${project}/stats`, facts, conversations, graph]);
const labels = ['tabFacts', 'tabGraph', 'tabConversations', 'tabSettings'].map(key => label(`projects.${key}`));
const route = `projects?id=${record.id}&source=library`;
const settingsTitle = label('projects.settingsIntroTitle');

test.use({ appPermissions: ['auth:self', 'project:read'] });

async function open(page, mockApi, tab) {
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname) && (pathname !== graph || tab === 'graph')) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/projects', { json: { projects: [record], total: 1 } });
    mockApi.respond('GET', '/api/projects/dashboard-summary', { json: {} });
    mockApi.respond('GET', project, { json: record });
    mockApi.respond('GET', `${project}/stats`, { json: {} });
    mockApi.respond('GET', facts, { json: [] });
    mockApi.respond('GET', conversations, { json: { conversations: [{ id: 'book-discussion', title: discussion }] } });
    if (tab === 'graph') mockApi.respond('GET', graph, { json: { nodes: [], edges: [] } });
    const main = await visit(page, route + (tab ? `&tab=${tab}` : ''));
    const bar = main.getByRole('tablist');
    return { main, bar, tabs: labels.map(name => bar.getByRole('tab', { name, exact: true })) };
}

const url = tab => `#/projects?id=${record.id}&source=library${tab ? `&tab=${tab}` : ''}`;
const reads = (mockApi, path) => mockApi.calls('GET', path).length;

async function selected(bar, index) {
    await expect(bar.getByRole('tab')).toHaveCount(4);
    for (const [position, name] of labels.entries()) await expect(bar.getByRole('tab').nth(position)).toHaveAccessibleName(name);
    await expect(bar.getByRole('tab', { selected: true })).toHaveCount(index < 0 ? 0 : 1);
    if (index >= 0) await expect(bar.getByRole('tab', { name: labels[index], exact: true })).toHaveAttribute('aria-selected', 'true');
}

function geometry(bar) {
    const round = value => Math.round(value * 100) / 100;
    const { x, y, width, height } = bar.getBoundingClientRect();
    const card = Array.from(bar.closest('.project-detail').querySelectorAll('.cs-section-card'))
        .find(node => node.querySelector('.cs-section-title')?.textContent === '项目设置');
    const tabs = [...bar.querySelectorAll('[role="tab"]')].map(tab => {
        const box = tab.getBoundingClientRect();
        const s = getComputedStyle(tab);
        return { box: [box.x - x, box.y - y, box.width, box.height].map(round),
            text: [s.fontSize, s.lineHeight, s.fontWeight, s.color], padding: s.padding };
    });
    return { list: [width, height].map(round), panelTop: round(card.getBoundingClientRect().top - y), tabs };
}

test.afterEach(async ({ mockApi }) => {
    expect(mockApi.requests.every(entry => entry.method === 'GET' && allowed.has(entry.path))).toBe(true);
    expect(mockApi.writes()).toEqual([]);
});

for (const [width, colorScheme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${colorScheme}: project tabs preserve manual activation, read-only panels and deep links`, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        const { main, bar, tabs } = await open(page, mockApi, 'settings');
        const [first, second, discussionTab, settingsTab] = tabs;
        const name = main.getByRole('textbox', { name: label('projects.projectName'), exact: true });
        const save = main.getByRole('button', { name: label('projects.saveSettings'), exact: true });
        const table = main.getByRole('table', { name: labels[2], exact: true });
        await expect(name).toHaveValue(record.name);
        await expect(name).toBeDisabled();
        await expect(save).toBeDisabled();
        await selected(bar, 3);
        expect(new URL(page.url()).hash).toBe(url('settings'));
        const historySize = await page.evaluate(() => history.length);
        const counts = [project, `${project}/stats`, facts, conversations].map(path => reads(mockApi, path));
        expect(counts.slice(2)).toEqual([0, 0]);
        await page.evaluate(() => document.fonts.ready);
        const layout = await bar.evaluate(geometry);
        await info.attach('project-tabs-layout', { body: JSON.stringify(layout), contentType: 'application/json' });
        console.log('project tabs layout', width, JSON.stringify(layout));
        const muted = colorScheme === 'light' ? 'rgb(115, 127, 147)' : 'rgb(146, 159, 181)';
        const current = colorScheme === 'light' ? 'rgb(25, 36, 56)' : 'rgb(232, 237, 246)';
        expect(layout).toEqual({
            list: [width === 1440 ? 840 : 358, 53], panelTop: 75,
            tabs: [[0, 60], [84, 64], [172, 64], [260, 36]].map(([offset, tabWidth], index) => ({
                box: [offset, 0, tabWidth, 52], text: ['14px', '20px', index === 3 ? '600' : '400', index === 3 ? current : muted],
                padding: index === 0 ? '16px 4px 14px 0px' : '16px 4px 14px'
            }))
        });
        await bar.screenshot({ path: info.outputPath('tabs.png'), animations: 'disabled' });

        await settingsTab.focus();
        await page.keyboard.press('Home');
        await expect(first).toBeFocused();
        await page.keyboard.press('ArrowRight');
        await expect(second).toBeFocused();
        await page.keyboard.press('End');
        await expect(settingsTab).toBeFocused();
        await page.keyboard.press('ArrowLeft');
        await expect(discussionTab).toBeFocused();
        await selected(bar, 3);
        expect(new URL(page.url()).hash).toBe(url('settings'));
        expect([reads(mockApi, facts), reads(mockApi, conversations)]).toEqual([0, 0]);

        await page.keyboard.press('Enter');
        await selected(bar, 2);
        await expect(discussionTab).toBeFocused();
        await expect(table.getByText(discussion, { exact: true })).toBeVisible();
        await expect(name).toHaveCount(0);
        expect(new URL(page.url()).hash).toBe(url('conversations'));
        const conversationReads = reads(mockApi, conversations);
        expect(conversationReads).toBeGreaterThan(0);
        for (const entry of mockApi.calls('GET', conversations)) expect(entry.query).toBe('?limit=100');
        await page.keyboard.press('Tab');
        await expect(main.locator('.cs-section-card').filter({ has: page.getByRole('table', { name: labels[2], exact: true }) })
            .getByRole('button', { name: label('common.refresh'), exact: true })).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(discussionTab).toBeFocused();

        await page.keyboard.press('ArrowRight');
        await expect(settingsTab).toBeFocused();
        await page.keyboard.press('Space');
        await selected(bar, 3);
        await expect(settingsTab).toBeFocused();
        await expect(name).toHaveValue(record.name);
        await expect(table).toHaveCount(0);
        expect(new URL(page.url()).hash).toBe(url('settings'));
        expect(await page.evaluate(() => history.length)).toBe(historySize);
        expect([reads(mockApi, project), reads(mockApi, `${project}/stats`), reads(mockApi, facts), reads(mockApi, conversations)])
            .toEqual([...counts.slice(0, 3), conversationReads]);
        await page.reload();
        await expect(name).toHaveValue(record.name);
        await selected(bar, 3);
    });
}

test('the settings tab names the region containing project settings', async ({ page, mockApi }) => {
    const { main, tabs } = await open(page, mockApi, 'settings');
    const panel = main.getByRole('tabpanel', { name: labels[3], exact: true });
    await expect(panel.getByText(settingsTitle, { exact: true })).toBeVisible({ timeout: 1500 });
    await expect(tabs[3]).toHaveAttribute('aria-controls', await panel.getAttribute('id'));
});

test('an unknown tab parameter keeps the address and shows no selected panel', async ({ page, mockApi }) => {
    const { main, bar } = await open(page, mockApi, 'not-a-panel');
    await expect(main.getByRole('heading', { name: record.name, exact: true })).toBeVisible();
    await selected(bar, -1);
    await expect(main.getByText(settingsTitle, { exact: true })).toHaveCount(0);
    await expect(main.getByRole('tabpanel', { name: /\S/ })).toHaveCount(0);
    expect(new URL(page.url()).hash).toBe(url('not-a-panel'));
    expect([reads(mockApi, facts), reads(mockApi, conversations)]).toEqual([0, 0]);
});

test('the project link with no tab opens the original first panel', async ({ page, mockApi }) => {
    const { main, bar } = await open(page, mockApi);
    await selected(bar, 0);
    await expect(main.getByRole('table', { name: labels[0], exact: true })).toBeVisible();
    expect(new URL(page.url()).hash).toBe(url());
    await expect.poll(() => reads(mockApi, facts)).toBeGreaterThan(0);
});

for (const width of [1440, 390]) {
    test(`${width}px: empty graph tab keeps the full-width card below the summary`, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
        const { main, bar } = await open(page, mockApi, 'graph');
        const card = main.locator('.project-graph-card');
        await expect(card).toBeVisible();
        await selected(bar, 1);
        await expect.poll(() => reads(mockApi, graph)).toBeGreaterThan(0);
        await page.evaluate(() => document.fonts.ready);
        const [frame, tabs, content] = await Promise.all([
            main.locator('.project-layout').boundingBox(), bar.boundingBox(), card.boundingBox()
        ]);
        const round = value => Math.round(value * 100) / 100;
        const geometry = {
            tabs: round(tabs.width), card: round(content.width), belowTabs: round(content.y - tabs.y)
        };
        expect(content.x).toBe(frame.x);
        expect(content.width).toBe(frame.width);
        expect(geometry).toEqual(width === 1440
            ? { tabs: 840, card: 1160, belowTabs: 83 }
            : { tabs: 358, card: 358, belowTabs: 83 });
        expect(new URL(page.url()).hash).toBe(url('graph'));
        expect([reads(mockApi, facts), reads(mockApi, conversations)]).toEqual([0, 0]);
        await info.attach('empty-graph-layout', { body: JSON.stringify(geometry), contentType: 'application/json' });
        console.log('project empty graph layout', width, JSON.stringify(geometry));
    });
}
