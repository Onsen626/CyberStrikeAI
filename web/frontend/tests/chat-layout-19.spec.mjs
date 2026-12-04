import { expect, label, test, visit, screenshot, conversationListFixture, STAMP } from './fixtures.mjs';

const history = '历史会话';
const newChat = '新建对话';
const button = (root, name) => root.getByRole('button', { name, exact: true });
for (const width of [1440, 390]) {
    test.describe('chat workspace ' + width, () => {
        test.use({ viewport: { width, height: 850 }, reducedMotion: 'reduce' });
        test('history overlays the full reading area and returns focus', async ({ page, mockApi }, info) => {
            mockApi.respond('GET','/api/conversations', {json:{conversations:[],total:0}});
            const main = await visit(page, 'chat');
            const header = main.locator('header.chat-header');
            const trigger = button(header, history);
            await expect(button(header, newChat)).toBeVisible({ timeout: 2000 });
            const panel = main.locator('.chat-panel');
            const area = await main.locator('.chat-page').boundingBox();
            const reading = await panel.boundingBox();
            expect(reading.width).toBeCloseTo(area.width, 0);
            const welcome = await main.locator('.chat-welcome').boundingBox();
            const messages = await main.locator('.chat-messages').boundingBox();
            expect(Math.abs(welcome.y + welcome.height / 2 - messages.y - messages.height / 2)).toBeLessThan(3);
            const input = main.locator('textarea');
            await expect(input).toBeInViewport({ ratio: 1 });
            expect((await input.boundingBox()).y).toBeLessThan((await main.locator('.chat-composer-context').boundingBox()).y);
            await screenshot(page, info, 'welcome-' + width);
            await trigger.click();
            const dialog = page.getByRole('dialog', { name: history });
            await expect(dialog).toBeVisible();
            expect((await panel.boundingBox()).width).toBe(reading.width);
            await screenshot(page, info, 'history-' + width);
            await button(dialog, label('common.close', '关闭')).click();
            await expect(trigger).toBeFocused();
        });
    });
}

test.describe('record management', () => {
    test.use({ appPermissions: ['auth:self', 'chat:read', 'chat:write', 'chat:delete'] });
    test('create from header, switch, rename and delete in history', async ({ page, mockApi }) => {
        const list = '/api/conversations';
        const old = { id: 'old-note', title: '馆藏初稿', updatedAt: STAMP };
        const fresh = { id: 'new-note', title: '新对话', updatedAt: STAMP };
        let rows = [old];
        mockApi.respond('GET', list, (_, url) => ({ json: conversationListFixture(rows, url) }));
        mockApi.respond('POST', list, () => { rows = [fresh, old]; return { json: fresh }; });
        for (const row of [old, fresh]) {
            mockApi.respond('GET', list + '/' + row.id, () => ({ json: { ...row, messages: [] } }));
            mockApi.respond('GET', list + '/' + row.id + '/plan-tasks', { json: { tasks: [] } });
        }
        mockApi.respond('PUT', list + '/' + old.id, request => {
            old.title = request.body.title;
            return { json: old };
        });
        mockApi.respond('DELETE', list + '/' + old.id, () => { rows = [fresh]; return { json: {} }; });
        const main = await visit(page, 'chat');
        const trigger = button(main, history);
        await button(main, newChat).click();
        await expect(page).toHaveURL(/conversation=new-note$/);
        await trigger.click();
        const dialog = page.getByRole('dialog', { name: history });
        await dialog.getByRole('button', { name: /^馆藏初稿/ }).click();
        await expect(page).toHaveURL(/conversation=old-note$/);
        await expect(trigger).toBeFocused();
        await trigger.click();
        const row = dialog.locator('.chat-conv-item').filter({ hasText: '馆藏初稿' });
        await button(row, label('chat.renameConversationTitle', '重命名')).click();
        const edit = dialog.getByRole('textbox', { name: label('chat.renameConversationTitle', '重命名') });
        await edit.fill('馆藏定稿');
        await edit.press('Enter');
        const renamed = dialog.locator('.chat-conv-item').filter({ hasText: '馆藏定稿' });
        await button(renamed, label('chat.deleteConversationTitle', '删除对话')).click();
        await button(page, label('common.ok', '确定')).click();
        await expect(renamed).toHaveCount(0);
        await expect(dialog.getByText('新对话', { exact: true })).toBeVisible();
        expect(mockApi.writes().map(call => [call.method, call.path])).toEqual([
            ['POST', list], ['PUT', list + '/' + old.id], ['DELETE', list + '/' + old.id]
        ]);
    });
});

test('reading an earlier paragraph stays in place while later text arrives', async ({ page, mockApi }, info) => {
    const question = '请展示馆藏目录。';
    const id = mockApi.enableChatStream(question);
    mockApi.respond('GET','/api/conversations', {json:{conversations:[],total:0}});
    const prefix = Array.from({ length: 80 }, (_, i) => '馆藏目录第 ' + (i + 1) + ' 行。').join('\n\n');
    const ending = '\n\n馆藏目录结束。';
    const detail = '/api/conversations/' + id;
    const records = [{ id: 'question', role: 'user', content: question }];
    let finished = false;
    mockApi.respond('GET', detail, () => ({ json: { id, title: '馆藏目录', messages: finished
        ? [...records, { id: 'answer', role: 'assistant', content: prefix + ending }] : records } }));
    // Release each local SSE chunk after the browser has displayed the preceding one.
    await page.addInitScript(({ prefix, ending }) => {
        const fetchFixture = window.fetch.bind(window);
        window.fetch = async (...args) => {
            const response = await fetchFixture(...args);
            if (!response.headers.get('content-type')?.includes('text/event-stream')) return response;
            const lines = (await response.text()).trim().split('\n\n');
            const chunks = lines.map(line => {
                if (!line.includes('"response_delta"') && !line.includes('"response"')) return line + '\n\n';
                const event = JSON.parse(line.slice(6));
                event.message = event.type === 'response' ? prefix + ending : event.data.accumulated ? ending : prefix;
                delete event.data.accumulated;
                return 'data: ' + JSON.stringify(event) + '\n\n';
            });
            return new Response(new ReadableStream({ start(controller) {
                const emit = text => controller.enqueue(new TextEncoder().encode(text));
                emit(chunks.splice(0, 3).join(''));
                window.appendFixture = () => emit(chunks.shift());
                window.finishFixture = () => { emit(chunks.join('')); controller.close(); };
            } }), { headers: response.headers });
        };
    }, { prefix, ending });
    const main = await visit(page, 'chat');
    const input = main.locator('textarea');
    await input.fill(question);
    await input.press('Enter');
    const output = main.locator('.chat-stream-text');
    await expect(output).toHaveText(prefix);
    const pane = main.locator('.chat-messages');
    await pane.evaluate(el => { el.scrollTop = 480; });
    const top = () => pane.evaluate(el => el.scrollTop);
    await expect.poll(top).toBe(480);
    await expect(main.getByRole('button', {name:/回到最新消息|回到底部/})).toHaveCount(0);
    expect(await main.locator('.chat-message-wrap button').evaluateAll(buttons => buttons.every(button => button.closest('[role=log]')))).toBe(true);
    const paragraph = await output.elementHandle();
    await page.evaluate(() => window.appendFixture());
    await expect(output).toHaveText(prefix + ending);
    expect(await paragraph.evaluate(el => el.isConnected)).toBe(true);
    expect(await top()).toBe(480);
    await screenshot(page, info, 'stream-reading');
    finished = true;
    await page.evaluate(() => window.finishFixture());
    await expect(main.locator('.chat-task-summary').getByText('馆藏目录结束。')).toBeAttached();
    await expect.poll(top, { timeout: 2000 }).toBe(480);
    await expect(input).toBeInViewport({ ratio: 1 });
});

test.describe('reviewing a saved record', () => {
    test.use({ colorScheme: 'dark' });
    test('the pending review stays between the transcript and input', async ({ page, mockApi }, info) => {
        const id = 'library-review';
        const item = { id, title: '资料整理', updatedAt: STAMP };
        const list = '/api/conversations';
        mockApi.respond('GET', list, (_, url) => ({ json: conversationListFixture([item], url) }));
        mockApi.respond('GET', list + '/' + id, { json: { ...item, messages: [
            { id: 'question', role: 'user', content: '请核对本周的馆藏资料。' },
            { id: 'reply', role: 'assistant', content: '馆藏目录已整理，附录有一项记录待核对。' }
        ] } });
        mockApi.respond('GET', list + '/' + id + '/plan-tasks', { json: { tasks: [] } });
        mockApi.respond('GET', '/api/hitl/pending', { json: { items: [
            { id: 'review', conversationId: id, toolName: '核对馆藏附录', mode: 'feedback' }
        ] } });
        const main = await visit(page, 'chat?conversation=' + id);
        const dock = main.locator('.chat-hitl-dock');
        await expect(dock.getByText('核对馆藏附录')).toBeVisible();
        const card = await dock.boundingBox(), composer = await main.locator('.chat-composer-box').boundingBox();
        const transcript = await main.locator('.chat-messages').boundingBox();
        expect(card.y).toBeGreaterThanOrEqual(transcript.y + transcript.height - 1);
        expect(card.y + card.height).toBeLessThanOrEqual(composer.y);
        expect(card.width).toBeCloseTo(composer.width, 0);
        await screenshot(page, info, 'review-dark');
        expect(mockApi.writes()).toEqual([]);
    });
});
