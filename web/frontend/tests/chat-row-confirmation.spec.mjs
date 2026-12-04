import { openHistoryDrawer } from './chat-history-helpers.mjs';
import { conversationListFixture, expect, label, STAMP, test, visit } from './fixtures.mjs';

const shelf = { id: 'library-shelf-chat', title: '河岸图书馆书目讨论', updatedAt: STAMP };
const index = { id: 'library-index-chat', title: '索引复核讨论', updatedAt: STAMP };
const detail = '/api/conversations/' + shelf.id;
const list = '/api/conversations';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', list, detail, detail + '/plan-tasks']);
const warning = label('chat.deleteConversationConfirm', '确认删除该对话？删除后不可恢复。');
const deleteName = label('chat.deleteConversationTitle', '删除对话');
const button = (region, name) => region.getByRole('button', { name, exact: true });

async function showHistory(page, mockApi, mayDelete, width) {
    await page.route('**/api/**', route => {
        const request = route.request(), path = new URL(request.url()).pathname;
        if ((request.method() === 'GET' && allowed.has(path)) ||
            (mayDelete && request.method() === 'DELETE' && path === detail)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/projects', { json: { projects: [] } });
    mockApi.respond('GET', list, (_, url) => ({ json: conversationListFixture([shelf, index], url) }));
    mockApi.respond('GET', detail, { json: { ...shelf, messages: [{ id: 'book-note', role: 'assistant', content: '馆藏讨论仍在当前对话。' }] } });
    mockApi.respond('GET', detail + '/plan-tasks', { json: { tasks: [], total: 0, completed: 0, running: false } });
    const main = await visit(page, `chat?conversation=${shelf.id}`);
    await expect(main.getByText('馆藏讨论仍在当前对话。', { exact: true })).toBeVisible();
    await openHistoryDrawer(page);
    const history = page.locator('.chat-sidebar-inner:visible');
    await expect(history.getByText(shelf.title, { exact: true })).toBeVisible();
    return history;
}

test.describe('history without delete permission', () => {
    test.use({ appPermissions: ['auth:self', 'chat:read'] });
    test('shows the records without delete confirmation triggers', async ({ page, mockApi }) => {
        const history = await showHistory(page, mockApi, false, 1440);
        await expect(button(history, deleteName)).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
    });
});

for (const [width, colorScheme, hasTouch] of [[1440, 'light', false], [390, 'dark', true]]) {
    test.describe(`row confirmation at ${width}px`, () => {
        test.use({ appPermissions: ['auth:self', 'chat:read', 'chat:delete'], viewport: { width, height: 900 }, colorScheme, hasTouch });
        test('keeps anchored cancellation, pending feedback, and the original delete outcome', async ({ page, mockApi }) => {
            const history = await showHistory(page, mockApi, true, width);
            const active = history.locator('.chat-conv-item').filter({ hasText: shelf.title });
            const trigger = button(active, deleteName);
            const popup = page.getByRole('dialog').filter({ hasText: warning }).last();
            const cancel = button(popup, label('common.cancel', '取消'));
            const confirm = button(popup, label('common.ok', '确定'));
            const url = page.url();
            const invoke = control => hasTouch ? control.tap() : control.press('Enter');
            const click = control => hasTouch ? control.tap() : control.click();
            const settle = async () => {
                await expect(popup).toBeVisible();
                await expect.poll(async () => (await popup.boundingBox())?.y ?? -10_000).toBeGreaterThan(-1_000);
            };

            await invoke(trigger);
            await settle();
            const mark = await popup.boundingBox(), anchor = await trigger.boundingBox();
            const semantic = await page.getByRole('dialog', { name: warning, exact: true }).count();
            const cancelFocused = await cancel.evaluate(el => el === document.activeElement);
            console.log('conversation popover', width, JSON.stringify({ mark, anchor, semantic, cancelFocused }));
            if (!hasTouch && cancelFocused) await page.keyboard.press('Enter');
            else await click(cancel);
            await expect(popup).toBeHidden();
            await expect(trigger).toBeFocused();
            await expect(history).toBeVisible();
            expect(mockApi.writes()).toEqual([]);

            let release;
            const waiting = new Promise(resolve => { release = resolve; });
            mockApi.respond('DELETE', detail, async () => {
                await waiting;
                return { status: 503, json: { error: '模拟目录暂时无法更新' } };
            });
            try {
                await invoke(trigger);
                await settle();
                const confirmRect = await confirm.boundingBox();
                await click(confirm);
                await expect.poll(() => mockApi.writes().length).toBe(1);
                await expect(cancel).toBeEnabled();
                await page.mouse.click(confirmRect.x + confirmRect.width / 2, confirmRect.y + confirmRect.height / 2);
                await expect(popup).toBeVisible();
                if (hasTouch) await cancel.tap();
            } finally { release(); }
            await expect(page.getByRole('alert').filter({ hasText: '模拟目录暂时无法更新' })).toBeVisible();
            await expect(popup).toBeHidden();
            await expect(history).toBeVisible();
            await expect(trigger).toBeEnabled();
            await expect(page).toHaveURL(url);

            mockApi.respond('DELETE', detail, () => {
                mockApi.respond('GET', list, (_, query) => ({ json: conversationListFixture([index], query) }));
                return { json: {} };
            });
            await invoke(trigger);
            await settle();
            await click(confirm);
            await expect(popup).toBeHidden();
            await expect(page).toHaveURL(current => current.hash === '#/chat');
            await expect(active).toHaveCount(0);
            await expect(history.getByText(index.title, { exact: true })).toBeVisible();
            expect(mockApi.writes().map(r => [r.method, r.path, r.body, r.status])).toEqual([
                ['DELETE', detail, null, 503], ['DELETE', detail, null, 200]
            ]);
            expect(semantic).toBe(1);
            if (!hasTouch) expect(cancelFocused).toBe(true);
            expect([anchor.width, anchor.height]).toEqual([24, 24]);
            expect(mark.x).toBeGreaterThanOrEqual(0);
            expect(mark.x + mark.width).toBeLessThanOrEqual(width + 1);
            expect(Math.min(Math.abs(mark.y - anchor.y - anchor.height), Math.abs(mark.y + mark.height - anchor.y))).toBeLessThan(16);
        });
    });
}
