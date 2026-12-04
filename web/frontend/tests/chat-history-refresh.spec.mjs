import { expect, test, visit, ready, label, conversationListFixture, screenshot, STAMP } from './fixtures.mjs';
import { openHistoryDrawer, historyDrawer, closeHistoryDrawer } from './chat-history-helpers.mjs';

const path = '/api/conversations';
const entries = Array.from({ length: 22 }, (_, i) => ({ id: 'catalog-' + i, title: '馆藏索引 ' + i, updatedAt: STAMP }));
const first = entries[0], older = entries[20];
const text = entry => '虚构目录正文：' + entry.title;
const data = entry => ({ ...entry, messages: [{ id: entry.id + '-note', role: 'user', content: text(entry) }] });
const list = (url, rows = entries) => ({ ...conversationListFixture(rows, url), limit: 20, offset: Number(url.searchParams.get('offset')) });
test.use({ appPermissions: ['auth:self', 'chat:read'] });

async function setup(page, api, rows = entries) {
    const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', path]);
    for (const entry of rows.filter((_, i) => i === 0 || i === 20)) {
        const p = path + '/' + entry.id;
        allowed.add(p);
        allowed.add(p + '/plan-tasks');
        api.respond('GET', p, { json: data(entry) });
        api.respond('GET', p + '/plan-tasks', { json: { tasks: [], total: 0, running: false } });
    }
    await page.route('**/api/**', route => {
        const req = route.request();
        if (req.method() === 'GET' && allowed.has(new URL(req.url()).pathname)) return route.fallback();
        api.unexpected.push(req.method() + ' ' + new URL(req.url()).pathname);
        return route.abort();
    });
    api.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
    api.respond('GET', path, (_, url) => ({ json: list(url, rows) }));
    await visit(page, rows.length ? 'chat?conversation=' + rows[0].id : 'chat');
}

test('restores the selected history page and transcript after browser reload', async ({page, mockApi}, info) => {
    await setup(page, mockApi);
    await openHistoryDrawer(page);
    const drawer = historyDrawer(page);
    await drawer.getByRole('button', {name:'Next'}).click();
    await drawer.getByTitle(older.title, {exact:true}).click();
    await expect(page.getByText(text(older), {exact:true})).toBeVisible();
    await page.reload();
    await ready(page);
    await expect(page.getByText(text(older), {exact:true})).toBeVisible();
    await openHistoryDrawer(page);
    await screenshot(page, info, 'history-after-browser-reload');
    await expect(drawer.getByTitle(older.title, {exact:true})).toHaveAttribute('aria-current','true');
    await expect(drawer.getByRole('navigation')).toContainText('2/2');
    await closeHistoryDrawer(page);
    await expect(page.locator('#chat-history-trigger')).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});

test('list and transcript refresh keep existing rows, focus and geometry during the read', async ({page, mockApi}, info) => {
    await setup(page, mockApi);
    const positions = loc => loc.evaluate(el => {
        const {x,y,width,height} = el.getBoundingClientRect(); return [x,y,width,height];
    });
    await openHistoryDrawer(page);
    const drawer = historyDrawer(page);
    const row = drawer.getByTitle(first.title, {exact:true});
    const refresh = drawer.getByRole('button', {name:label('chat.refreshConversationList')});
    const scroll = drawer.locator('.chat-conv-list');
    const offset = await scroll.evaluate(el => { el.scrollTop = 75; return el.scrollTop; });
    expect(offset).toBe(75);
    const before = [await positions(drawer), await positions(row)];
    let release;
    const pending = new Promise(resolve => {release=resolve});
    mockApi.respond('GET',path,async (_,url) => {await pending; return {json:list(url)};});
    const reads = mockApi.calls('GET',path).length;
    try {
        await refresh.click();
        await expect.poll(()=>mockApi.calls('GET',path).length).toBeGreaterThan(reads);
        await expect(refresh).toBeFocused();
        expect([await positions(drawer), await positions(row)]).toEqual(before);
        await expect(drawer.getByText('暂无历史对话')).toHaveCount(0);
        await screenshot(page, info, 'history-list-refresh');
    } finally { release(); }
    await expect.poll(() => mockApi.calls('GET', path).at(-1)?.fulfilled).toBe(true);
    expect(await scroll.evaluate(el => el.scrollTop)).toBe(offset);
    expect([await positions(drawer), await positions(row)]).toEqual(before);
    await closeHistoryDrawer(page);
    const message = page.getByText(text(first),{exact:true});
    const original = await positions(message);
    const p = path+'/'+first.id;
    let done;
    const wait = new Promise(resolve=>{done=resolve});
    mockApi.respond('GET',p,async()=>{await wait;return {json:data(first)};});
    const requests = mockApi.calls('GET',p).length;
    try {
        await page.getByRole('button',{name:'刷新对话',exact:true}).click();
        await expect.poll(()=>mockApi.calls('GET',p).length).toBeGreaterThan(requests);
        await screenshot(page, info, 'history-transcript-refresh');
        expect(await positions(message)).toEqual(original);
    } finally { done(); }
    await expect(message).toBeVisible();
    expect(mockApi.writes()).toEqual([]);
});

test('keeps the confirmed empty list in place during refresh and distinguishes read errors',async ({page,mockApi},info)=>{
    await setup(page, mockApi, []);
    const blank = {conversations:[],projectGroups:[],total:0,limit:20,offset:0};
    mockApi.respond('GET',path,{json:blank});
    await openHistoryDrawer(page);
    const drawer=historyDrawer(page), refresh=drawer.getByRole('button',{name:label('chat.refreshConversationList')});
    const empty=drawer.getByText('暂无历史对话',{exact:true});
    await expect(empty).toBeVisible();
    const bounds=await empty.boundingBox();
    let release;
    const gate=new Promise(resolve=>{ release=resolve; });
    mockApi.respond('GET',path,async()=>{await gate;return {status:503,json:{error:'目录暂未返回'}};});
    const before=mockApi.calls('GET',path).length;
    try {
        await refresh.click();
        await expect.poll(()=>mockApi.calls('GET',path).length).toBeGreaterThan(before);
        await screenshot(page,info,'history-empty-refresh');
        expect(await empty.boundingBox({timeout:1000})).toEqual(bounds);
    } finally {release();}
    await expect(drawer.getByText('目录暂未返回',{exact:false})).toBeVisible();
    await expect(empty).toHaveCount(0);
    await screenshot(page,info,'history-read-error');
    mockApi.respond('GET',path,{json:blank});
    await refresh.click();
    await expect(empty).toBeVisible();
    await expect(drawer.getByText('目录暂未返回',{exact:false})).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
});

test('restores a project history from a deep link when the default workspace has no rows', async ({page, mockApi}, info) => {
    const rows = entries.map(entry => ({ ...entry, projectId: 'catalog-group' }));
    await setup(page, mockApi, rows);
    // The default group's first GET legitimately has no rows; its projectGroups covers all accessible groups.
    const defaultRequest = mockApi.calls('GET', path).find(call => new URLSearchParams(call.query).get('project_id') === '__none__');
    expect(defaultRequest).toBeDefined();
    await page.reload();
    await ready(page);
    await expect(page.getByText(text(first), {exact:true})).toBeVisible();
    await openHistoryDrawer(page);
    const drawer = historyDrawer(page);
    await expect(drawer.getByTitle(first.title, {exact:true})).toHaveAttribute('aria-current','true');
    await expect(drawer.locator('.chat-conv-group-toggle[aria-expanded="true"]')).toContainText('22');
    await screenshot(page, info, 'history-group-restored');
    expect(mockApi.writes()).toEqual([]);
});
