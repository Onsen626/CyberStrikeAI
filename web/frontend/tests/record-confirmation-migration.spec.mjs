import { expect, label, STAMP, test, visit } from './fixtures.mjs';

const chatId = 'library-archive-chat';
const chat = '/api/conversations/' + chatId;
const turnId = 'catalog-question';
const archive = { id: chatId, title: '馆藏讨论记录', createdAt: STAMP, updatedAt: STAMP };
const question = '河岸图书馆什么时候开放？';
const answer = '图书馆星期二开放。';
const previous = { id: 'archive-note', role: 'assistant', content: '本周馆藏书目已登记。' };
const messages = [previous, { id: turnId, role: 'user', content: question }, { id: 'catalog-answer', role: 'assistant', content: answer }];
const role = { name: '图书馆校对员', description: '馆藏书目校对', tools: [], enabled: true };
const defaultRole = { name: '默认', tools: [], enabled: true };
const roleList = '/api/roles';
const common = ['/api/auth/validate', '/api/notifications/summary'];
const button = (root, name) => root.getByRole('button', { name, exact: true });
const failure = '馆藏夹具暂时拒绝该请求';
const cases = [
    {
        key: 'chat turn', route: 'chat?conversation=' + chatId,
        permissions: ['chat:read'], removePermission: 'chat:delete',
        allowed: ['/api/projects', '/api/conversations', chat, chat + '/plan-tasks'],
        method: 'POST', endpoint: chat + '/delete-turn', body: { messageId: turnId },
        trigger: label('chat.deleteTurnTitle', '删除本轮'), title: label('chat.deleteTurnTitle', '删除本轮'),
        description: label('chat.deleteTurnConfirm', '将删除该轮提问与全部回答，删除后不可恢复。'),
        confirm: label('common.delete', '删除'), success: label('chat.turnDeleted', '已删除该轮'),
        keep: previous.content, remove: answer, read: chat,
        setup(mockApi, removed = false) {
            mockApi.respond('GET', '/api/projects', { json: { projects: [] } });
            mockApi.respond('GET', '/api/conversations', { json: { conversations: [archive], total: 1 } });
            mockApi.respond('GET', chat + '/plan-tasks', { json: { tasks: [], total: 0, completed: 0, running: false } });
            mockApi.respond('GET', chat, { json: { ...archive, messages: removed ? [previous] : messages } });
        }
    },
    {
        key: 'catalog role', route: 'roles-management', permissions: ['roles:read'], removePermission: 'roles:delete',
        allowed: [roleList], method: 'DELETE', endpoint: roleList + '/' + encodeURIComponent(role.name), body: null,
        trigger: '删除 ' + role.name, title: `删除角色「${role.name}」？`,
        description: '已绑定该角色的对话将失去对应提示词与工具配置。', confirm: '确定', success: '已删除',
        keep: defaultRole.name, remove: role.name, read: roleList,
        setup(mockApi, removed = false) {
            mockApi.respond('GET', roleList, { json: { roles: removed ? [defaultRole] : [defaultRole, role] } });
        }
    }
];

async function setup(page, mockApi, config, allowWrite) {
    const paths = new Set([...common, ...config.allowed]);
    config.setup(mockApi);
    await page.route('**/api/**', route => {
        const request = route.request(), path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && paths.has(path)) return route.fallback();
        if (allowWrite && request.method() === config.method && path === config.endpoint) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
        return route.abort('blockedbyclient');
    });
    const main = await visit(page, config.route);
    await expect(main.getByText(config.remove, { exact: true })).toBeVisible();
    return main;
}

for (const config of cases) {
    test.describe(config.key + ': no delete permission', () => {
        test.use({ appPermissions: ['auth:self', ...config.permissions] });
        test('sees the record without the delete action', async ({ page, mockApi }) => {
            const main = await setup(page, mockApi, config, false);
            await expect(button(main, config.trigger)).toHaveCount(0);
            expect(mockApi.writes()).toEqual([]);
        });
    });

    test.describe(config.key + ': with delete permission', () => {
        test.use({ appPermissions: ['auth:self', ...config.permissions, config.removePermission] });
        for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
            test(`${width}px: confirmation preserves pending dismissal, error, focus and record refresh`, async ({ page, mockApi }) => {
                await page.setViewportSize({ width, height: 880 });
                await page.emulateMedia({ colorScheme: theme, reducedMotion: width === 390 ? 'reduce' : 'no-preference' });
                const main = await setup(page, mockApi, config, true);
                const trigger = button(main, config.trigger);
                const dialog = page.getByRole('dialog', { name: config.title, exact: true });
                const cancel = button(dialog, '取消'), confirm = button(dialog, config.confirm);
                const url = page.url();
                if (config.key === 'catalog role') await expect(button(main, '删除 默认')).toHaveCount(0);

                await trigger.press('Enter');
                await expect(dialog).toHaveAccessibleDescription(config.description);
                const layout = await dialog.evaluate(el => ({
                    width: parseFloat(getComputedStyle(el).width),
                    focus: el.contains(document.activeElement),
                    active: document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim().slice(0, 25)
                }));
                console.log('record confirmation layout', config.key, width, JSON.stringify(layout));
                await cancel.press('Enter');
                await expect(dialog).toBeHidden();
                await expect(trigger).toBeFocused();
                expect(mockApi.writes()).toEqual([]);

                let release;
                const waiting = new Promise(resolve => { release = resolve; });
                mockApi.respond(config.method, config.endpoint, async () => {
                    await waiting;
                    return { status: 503, json: { error: failure } };
                });
                const reads = mockApi.calls('GET', config.read).length;
                try {
                    await trigger.press('Enter');
                    const rect = await confirm.boundingBox();
                    await confirm.click();
                    await expect.poll(() => mockApi.writes().length).toBe(1);
                    await expect(cancel).toBeEnabled();
                    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
                    await expect(dialog).toBeVisible();
                    if (width === 390) {
                        await page.keyboard.press('Escape');
                        await expect(dialog).toBeHidden();
                        await expect(trigger).toBeFocused();
                    }
                } finally { release(); }
                await expect(page.getByRole('alert').filter({ hasText: failure })).toBeVisible();
                await expect(dialog).toBeHidden();
                await expect(trigger).toBeFocused();
                expect(mockApi.calls('GET', config.read)).toHaveLength(reads);

                mockApi.respond(config.method, config.endpoint, () => {
                    config.setup(mockApi, true);
                    return { json: {} };
                });
                await trigger.press('Enter');
                await confirm.press('Enter');
                await expect(dialog).toBeHidden();
                await expect(page.getByRole('alert').filter({ hasText: config.success })).toBeVisible();
                await expect(main.getByText(config.remove, { exact: true })).toHaveCount(0);
                await expect(main.getByText(config.keep, { exact: true }).first()).toBeVisible();
                await expect(page).toHaveURL(url);
                expect(mockApi.calls('GET', config.read)).toHaveLength(reads + 1);
                expect(mockApi.writes().map(r => [r.method, r.path, r.body, r.status])).toEqual([
                    [config.method, config.endpoint, config.body, 503], [config.method, config.endpoint, config.body, 200]
                ]);
                expect(layout).toEqual({ width: Math.min(400, width - 32), focus: true, active: '取消' });
            });
        }
    });
}
