import { CONVERSATION, conversationListFixture, expect, label, test, visit } from './fixtures.mjs';
import { historyDrawer, openHistoryDrawer } from './chat-history-helpers.mjs';

test('history marks confirmed running and human review separately', async ({ page, mockApi }, info) => {
    const rows = [CONVERSATION, { id: 'proof-reading', title: '书目校对' }, { id: 'just-history', title: '往期笔记' }];
    let active = rows.slice(0, 2).map(row => ({ conversationId: row.id, status: 'running' }));
    mockApi.respond('GET', '/api/conversations', (_, url) => ({ json: conversationListFixture(rows, url) }));
    mockApi.respond('GET', '/api/agent-loop/tasks', () => ({ json: { tasks: active } }));
    mockApi.respond('GET', '/api/hitl/pending', (_, url) => ({ json: { items: url.searchParams.has('conversationId') ? [] : [
        { conversationId: CONVERSATION.id, reviewer: 'human', status: 'pending' },
        { conversationId: 'proof-reading', reviewer: 'audit_agent', status: 'audit_running' },
        { conversationId: 'just-history', reviewer: 'human', status: 'pending' }
    ] } }));
    await visit(page, 'chat?conversation=' + CONVERSATION.id);
    await openHistoryDrawer(page);
    const drawer = historyDrawer(page);
    const row = title => drawer.getByTitle(title, { exact: true });
    await expect(row(CONVERSATION.title).getByText('等待批准', { exact: true })).toBeVisible();
    await expect(row('书目校对').getByText('执行中', { exact: true })).toBeVisible();
    await expect(row('往期笔记')).not.toContainText(/等待批准|执行中|已完成/);
    await drawer.screenshot({ path: info.outputPath('history-status.png'), animations: 'disabled' });
    active = [];
    await drawer.locator('.chat-sidebar-refresh').click();
    await expect(drawer.getByText(/^(等待批准|执行中|已完成)$/)).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
});

test('a finished text-only mock reply has no raw-event panel', async ({ page, mockApi }) => {
    const path = '/api/conversations/' + CONVERSATION.id;
    const reply = '模拟正文已保存。';
    mockApi.respond('GET', '/api/agent-loop/tasks', { json: { tasks: [] } });
    mockApi.respond('POST', '/api/agent/stream', () => {
        mockApi.respond('GET', path, { json: { ...CONVERSATION,
            messages: [...CONVERSATION.messages, { id: 'fixture-final', role: 'assistant', content: reply }]
        } });
        const events = [
            { type: 'response', message: reply, data: { conversationId: CONVERSATION.id, messageId: 'fixture-final' } },
            { type: 'done', data: {} }
        ];
        return { contentType: 'text/event-stream; charset=utf-8', body: events.map(event => `data: ${JSON.stringify(event)}\n\n`).join('') };
    });
    const main = await visit(page, 'chat?conversation=' + CONVERSATION.id);
    await main.getByRole('textbox', { name: label('chat.composerLabel', '对话内容'), exact: true }).fill('你好');
    await main.getByRole('button', { name: label('chat.send', '发送'), exact: true }).click();
    await expect(main.locator('.chat-msg-assistant').last()).toContainText(reply);
    await expect(main.getByText(/本轮原始事件|Raw events/i)).toHaveCount(0);
    expect(mockApi.writes().map(write => write.path)).toEqual(['/api/agent/stream']);
});
