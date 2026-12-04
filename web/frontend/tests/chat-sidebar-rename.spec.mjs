import { openHistoryDrawer } from './chat-history-helpers.mjs';
import { conversationListFixture, expect, label, STAMP, test, visit } from './fixtures.mjs';

const archive = { id: 'library-rename-record', title: '馆藏讨论初稿', updatedAt: STAMP };
const list = '/api/conversations';
const detail = list + '/' + archive.id;
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', list, detail, detail + '/plan-tasks']);
const renameName = label('chat.renameConversationTitle', '重命名');
const saveName = label('common.save', '保存');
const cancelName = label('common.cancel', '取消');
const button = (region, name) => region.getByRole('button', { name, exact: true });

async function openHistory(page, mockApi, canWrite, touch) {
    await page.route('**/api/**', route => {
        const request = route.request(), path = new URL(request.url()).pathname;
        if ((request.method() === 'GET' && allowed.has(path)) ||
            (canWrite && request.method() === 'PUT' && path === detail)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
        return route.abort('blockedbyclient');
    });
    let title = archive.title;
    const record = () => ({ ...archive, title });
    mockApi.respond('GET', '/api/projects', { json: { projects: [] } });
    mockApi.respond('GET', list, (_, url) => ({ json: conversationListFixture([record()], url) }));
    mockApi.respond('GET', detail + '/plan-tasks', { json: { tasks: [] } });
    mockApi.respond('GET', detail, () => ({
        json: { ...record(), messages: [{ id: 'library-note', role: 'user', content: '旧书目中的原始讨论。' }] }
    }));
    if (canWrite) mockApi.respond('PUT', detail, request => {
        title = request.body.title;
        return { json: record() };
    });
    const main = await visit(page, 'chat?conversation=' + archive.id);
    const transcript = main.getByText('旧书目中的原始讨论。', { exact: true });
    await expect(transcript).toBeVisible();
    await openHistoryDrawer(page);
    const sidebar = page.locator('.chat-sidebar-inner:visible');
    await expect(sidebar.getByText(archive.title, { exact: true })).toBeVisible();
    return { sidebar, transcript };
}

test.describe('read-only history', () => {
    test.use({ appPermissions: ['auth:self', 'chat:read'] });
    test('keeps rename unavailable', async ({ page, mockApi }) => {
        const { sidebar } = await openHistory(page, mockApi, false, false);
        await expect(button(sidebar, renameName)).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
    });
});

for (const [width, colorScheme, hasTouch] of [[1440, 'light', false], [390, 'dark', true]]) {
    test.describe(`history rename at ${width}px`, () => {
        test.use({ appPermissions: ['auth:self', 'chat:read', 'chat:write'],
            viewport: { width, height: 900 }, colorScheme, hasTouch, reducedMotion: 'reduce' });
        test('keeps the draft, cancel, empty submission and save in the current conversation', async ({ page, mockApi }) => {
            const { sidebar, transcript } = await openHistory(page, mockApi, true, hasTouch);
            const trigger = button(sidebar, renameName);
            const textbox = sidebar.getByRole('textbox', { name: renameName, exact: true });
            const save = button(sidebar, saveName);
            const cancel = button(sidebar, cancelName);
            const form = sidebar.getByRole('form', { name: renameName, exact: true });
            const reopen = async () => {
                if (hasTouch) await trigger.tap(); else await trigger.press('Enter');
                await expect(textbox).toHaveValue(archive.title);
                await expect(textbox).toBeFocused();
            };
            await reopen();
            const measure = async control => {
                const { width, height } = await control.boundingBox();
                return { width, height };
            };
            console.log('rename controls', width, JSON.stringify({
                textbox: await measure(textbox), save: await measure(save), cancel: await measure(cancel)
            }));
            expect(await measure(save)).toEqual({ width: 52, height: 24 });
            expect(await measure(cancel)).toEqual({ width: 52, height: 24 });
            await textbox.fill('未保存的馆藏草稿');
            if (hasTouch) await cancel.tap();
            else {
                await textbox.press('Tab');
                await expect(save).toBeFocused();
                await save.press('Tab');
                await expect(cancel).toBeFocused();
                await cancel.press('Space');
            }
            await expect(textbox).toBeHidden();
            expect(mockApi.writes()).toEqual([]);
            if (!hasTouch) {
                await reopen();
                await textbox.fill('另一个未保存的馆藏草稿');
                await textbox.press('Escape');
                await expect(textbox).toBeHidden();
                expect(mockApi.writes()).toEqual([]);
            }
            await reopen();
            await textbox.fill('   ');
            if (hasTouch) await save.tap(); else await textbox.press('Enter');
            await expect(textbox).toBeHidden();
            expect(mockApi.writes()).toEqual([]);

            await reopen();
            const namedForm = await form.count();
            await textbox.fill('  馆藏讨论修订版  ');
            if (hasTouch) await save.tap(); else await textbox.press('Enter');
            await expect(textbox).toBeHidden();
            await expect(sidebar.getByText('馆藏讨论修订版', { exact: true })).toBeVisible();
            await expect(page).toHaveURL(url => url.hash === '#/chat?conversation=' + archive.id);
            await expect(transcript).toBeVisible();
            expect(mockApi.writes().map(({ method, path, body }) => ({ method, path, body })))
                .toEqual([{ method: 'PUT', path: detail, body: { title: '馆藏讨论修订版' } }]);
            expect(namedForm).toBe(1);
        });
    });
}
