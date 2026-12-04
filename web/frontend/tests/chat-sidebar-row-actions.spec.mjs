import { openHistoryDrawer } from './chat-history-helpers.mjs';
import { conversationListFixture, expect, label, STAMP, test, visit } from './fixtures.mjs';

const entry = { id: 'library-pin-record', title: '馆藏目录讨论', updatedAt: STAMP };
const list = '/api/conversations';
const pinPath = list + '/' + entry.id + '/pinned';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', list]);
const renameLabel = label('chat.renameConversationTitle', '重命名');
const pinLabel = label('chat.pin', '置顶');
const unpinLabel = label('chat.unpin', '取消置顶');
const deleteLabel = label('chat.deleteConversationTitle', '删除对话');
const button = (region, name) => region.getByRole('button', { name, exact: true });

for (const [width, colorScheme, hasTouch] of [[1440, 'light', false], [390, 'dark', true]]) {
    test.describe(`history row actions at ${width}px`, () => {
        test.use({ appPermissions: ['auth:self', 'chat:read', 'chat:write', 'chat:delete'],
            viewport: { width, height: 900 }, colorScheme, hasTouch, reducedMotion: 'reduce' });

        test('keeps row button sizes, visible labels and one read-backed pin toggle per activation', async ({ page, mockApi }) => {
            const detailPath = '/api/conversations/' + entry.id;
            allowed.add(detailPath);
            allowed.add(detailPath + '/plan-tasks');
            mockApi.respond('GET', detailPath, { json: { ...entry, messages: [] } });
            mockApi.respond('GET', detailPath + '/plan-tasks', { json: { tasks: [] } });
            await page.route('**/api/**', route => {
                const request = route.request(), path = new URL(request.url()).pathname;
                if ((request.method() === 'GET' && allowed.has(path)) ||
                    (request.method() === 'PUT' && path === pinPath)) return route.fallback();
                mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
                return route.abort('blockedbyclient');
            });
            let pinned = false;
            mockApi.respond('GET', '/api/projects', { json: { projects: [] } });
            mockApi.respond('GET', list, (_, url) => ({
                json: conversationListFixture([{ ...entry, pinned }], url)
            }));
            mockApi.respond('PUT', pinPath, request => {
                pinned = request.body.pinned;
                return { json: {} };
            });
            const main = await visit(page, 'chat');
            await openHistoryDrawer(page);
            const sidebar = page.locator('.chat-sidebar-inner:visible');
            const row = sidebar.getByRole('listitem').filter({ hasText: entry.title });
            const select = row.getByRole('button', { name: new RegExp('^' + entry.title) });
            const edit = button(row, renameLabel), pin = button(row, pinLabel), unpin = button(row, unpinLabel);
            await expect(select).toBeVisible();
            for (const control of [edit, pin]) {
                const { width, height } = await control.boundingBox();
                expect([width, height]).toEqual([24, 24]);
                const glyph = await control.locator('svg').boundingBox();
                expect([glyph.width, glyph.height]).toEqual([16, 16]);
            }
            if (!hasTouch) {
                await select.press('Tab');
                await expect(edit).toBeFocused();
                await edit.press('Tab');
                await expect(pin).toBeFocused();
                await pin.press('Tab');
                await expect(button(row, deleteLabel)).toBeFocused();
                await edit.hover();
                const hint = page.getByRole('tooltip').filter({ hasText: renameLabel });
                await expect(hint).toBeVisible();
                await expect(edit).toHaveAccessibleDescription(renameLabel);
            }
            const before = mockApi.calls('GET', list).length;
            if (hasTouch) await pin.tap(); else await pin.press('Enter');
            await expect(unpin).toBeVisible();
            if (!hasTouch) await expect(unpin).toBeFocused();
            if (hasTouch) await unpin.tap(); else await unpin.press('Space');
            await expect(pin).toBeVisible();
            expect(mockApi.calls('GET', list)).toHaveLength(before + 2);
            expect(mockApi.writes().map(({ method, path, body }) => ({ method, path, body }))).toEqual([
                { method: 'PUT', path: pinPath, body: { pinned: true } },
                { method: 'PUT', path: pinPath, body: { pinned: false } }
            ]);
            await expect(page).toHaveURL(url => url.hash === '#/chat?conversation=' + entry.id);
        });
    });
}
