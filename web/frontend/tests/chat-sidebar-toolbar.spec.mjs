import { openHistoryDrawer, closeHistoryDrawer } from './chat-history-helpers.mjs';
import { conversationListFixture, expect, label, STAMP, test, visit } from './fixtures.mjs';

const list = '/api/conversations';
const existing = { id: 'library-existing-record', title: '馆藏编目讨论', updatedAt: STAMP };
const createLabel = label('chat.createConversation', '新建对话');
const created = { id: 'library-created-record', title: createLabel, updatedAt: STAMP };
const createdDetail = list + '/' + created.id;
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects',
    list, createdDetail, createdDetail + '/plan-tasks']);
const button = (region, name) => region.getByRole('button', { name, exact: true });
const createButton = region => region.getByRole('button', { name: new RegExp(`^(?:plus )?${createLabel}$`) });
const manageLabel = label('chat.batchManage', '批量管理');
const cancelLabel = label('common.cancel', '取消');
const deleteLabel = label('chat.batchDelete', '批量删除');

async function openHistory(page, mockApi, canCreate, touch) {
    const detailPath = '/api/conversations/' + existing.id;
    allowed.add(detailPath);
    allowed.add(detailPath + '/plan-tasks');
    mockApi.respond('GET', detailPath, { json: { ...existing, messages: [] } });
    mockApi.respond('GET', detailPath + '/plan-tasks', { json: { tasks: [] } });
    await page.route('**/api/**', route => {
        const request = route.request(), path = new URL(request.url()).pathname;
        if ((request.method() === 'GET' && allowed.has(path)) ||
            (canCreate && request.method() === 'POST' && path === list)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
        return route.abort('blockedbyclient');
    });
    let records = [existing];
    mockApi.respond('GET', '/api/projects', { json: { projects: [] } });
    mockApi.respond('GET', list, (_, url) => ({ json: conversationListFixture(records, url) }));
    mockApi.respond('GET', createdDetail, { json: { ...created, messages: [] } });
    mockApi.respond('GET', createdDetail + '/plan-tasks', { json: { tasks: [] } });
    if (canCreate) mockApi.respond('POST', list, () => {
        records = [created, existing];
        return { json: { id: created.id } };
    });
    const main = await visit(page, 'chat');
    await openHistoryDrawer(page);
    const sidebar = page.locator('.chat-sidebar-inner:visible');
    await expect(sidebar.getByText(existing.title, { exact: true })).toBeVisible();
    return sidebar;
}

async function metrics(control) {
    return control.evaluate(el => {
        const size = el.getBoundingClientRect(), style = getComputedStyle(el);
        return [size.width, size.height, style.color, style.fontSize, style.fontWeight, style.borderRadius];
    });
}

test.describe('read-only toolbar', () => {
    test.use({ appPermissions: ['auth:self', 'chat:read'] });
    test('disables creation and omits batch controls', async ({ page, mockApi }) => {
        const sidebar = await openHistory(page, mockApi, false, false);
        await expect(button(sidebar, manageLabel)).toHaveCount(0);
        await closeHistoryDrawer(page);
        expect(mockApi.writes()).toEqual([]);
        await expect(createButton(page)).toBeDisabled();
        await expect(createButton(page)).toHaveAccessibleName(createLabel, { timeout: 1_000 });
    });
});

for (const [width, colorScheme, hasTouch] of [[1440, 'light', false], [390, 'dark', true]]) {
    test.describe(`history toolbar at ${width}px`, () => {
        test.use({ appPermissions: ['auth:self', 'chat:read', 'chat:write', 'chat:delete'],
            viewport: { width, height: 900 }, colorScheme, hasTouch, reducedMotion: 'reduce' });

        test('keeps batch selection and cancellation, then creates one conversation', async ({ page, mockApi }) => {
            const sidebar = await openHistory(page, mockApi, true, hasTouch);
            const manage = button(sidebar, manageLabel);
            const cancel = button(sidebar, cancelLabel);
            const remove = button(sidebar, deleteLabel);
            const newChat = createButton(page);
            const all = sidebar.getByRole('checkbox', { name: label('chat.selectPage', '全选本页'), exact: true });
            const invoke = control => hasTouch ? control.tap() : control.press('Enter');
            const closedState = await manage.getAttribute('aria-expanded');
            const idle = { batch: await metrics(manage) };
            console.log('toolbar at rest', width, JSON.stringify(idle));
            const primary = hasTouch ? 'rgb(255, 255, 255)' : 'rgb(102, 1, 229)';
            expect(idle.batch).toEqual([80, 24, primary, '14px', '600', '6px']);
            await invoke(manage);
            if (!hasTouch) await expect(cancel).toBeFocused();
            await expect(remove).toBeDisabled();
            const openState = await cancel.getAttribute('aria-expanded');
            const controlsId = await cancel.getAttribute('aria-controls');
            const managing = { cancel: await metrics(cancel), disabledDelete: await metrics(remove) };
            console.log('toolbar in batch', width, JSON.stringify(managing));
            expect(managing.cancel).toEqual([52, 24, hasTouch ? 'rgb(255, 255, 255)' : 'rgb(24, 23, 27)', '14px', '600', '6px']);
            expect(managing.disabledDelete).toEqual([80, 24,
                hasTouch ? 'rgba(249, 249, 249, 0.35)' : 'rgba(28, 31, 35, 0.35)', '14px', '600', '6px']);
            if (hasTouch) await all.tap(); else await all.press('Space');
            await expect(all).toBeChecked();
            await expect(remove).toBeEnabled();
            await invoke(cancel);
            await expect(remove).toHaveCount(0);
            if (!hasTouch) await expect(manage).toBeFocused();
            await invoke(manage);
            await expect(all).not.toBeChecked();
            await expect(remove).toBeDisabled();
            let linksSelection = false;
            if (controlsId) {
                linksSelection = await all.evaluate((element, id) => document.getElementById(id)?.contains(element) ?? false, controlsId);
            }
            await invoke(cancel);
            expect(mockApi.writes()).toEqual([]);

            await closeHistoryDrawer(page);
            const accessibleCreateCount = await button(page, createLabel).count();
            await invoke(newChat);
            await expect(page).toHaveURL(url => url.hash === '#/chat?conversation=' + created.id);
            await expect.poll(() => mockApi.calls('GET', createdDetail).some(call => call.fulfilled)).toBe(true);
            expect(mockApi.writes().map(({ method, path, body }) => ({ method, path, body })))
                .toEqual([{ method: 'POST', path: list, body: { title: label('chat.newChat') } }]);
            expect([closedState, openState, linksSelection, accessibleCreateCount]).toEqual(['false', 'true', true, 1]);
        });
    });
}
