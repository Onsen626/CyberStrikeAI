import { expect, PROJECT, test, visit } from './fixtures.mjs';

const book = { id: 'reading-club', title: '读书会：《小王子》第三章', updated_at: '2026-11-01T08:00:00Z' };
const list = `/api/projects/${PROJECT.id}/conversations`;
const binding = `/api/conversations/${book.id}/project`;
const button = (root, name) => root.getByRole('button', { name, exact: true });

async function openPanel(page, mockApi) {
    mockApi.respond('GET', list, { json: { conversations: [book] } });
    const main = await visit(page, `projects?id=${PROJECT.id}&tab=conversations`);
    const table = main.getByRole('table', { name: '关联对话' });
    const trigger = button(table.getByRole('row').filter({ hasText: book.title }), '解绑');
    await expect(trigger).toBeVisible();
    return { trigger, table, dialog: page.getByRole('dialog', { name: '解绑', exact: true }) };
}

test.describe('with conversation write permission only', () => {
    test.use({ appPermissions: ['project:read', 'chat:write'] });

    test('keyboard cancellation returns focus and sends no write', async ({ page, mockApi }) => {
        const { trigger, dialog } = await openPanel(page, mockApi);
        await trigger.press('Enter');
        await expect(dialog).toHaveAccessibleDescription('解除该对话与当前项目的绑定？');
        await expect(dialog).toHaveClass(/cs-fluid-confirm/, { timeout: 1000 });
        await button(dialog, '取消').press('Enter');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
    });

    test('failed unbind closes the dialog and keeps the book discussion', async ({ page, mockApi }) => {
        mockApi.fail('PUT', binding, '示例讨论解绑失败');
        const { trigger, dialog } = await openPanel(page, mockApi);
        const reads = mockApi.calls('GET', list).length;
        await trigger.click();
        await button(dialog, '解绑').click();
        await expect(page.getByRole('alert')).toContainText('示例讨论解绑失败');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeEnabled();
        expect(mockApi.calls('GET', list)).toHaveLength(reads);
        expect(mockApi.writes().map(({ method, path, query, body }) => [method, path, query, body]))
            .toEqual([['PUT', binding, '', { projectId: '' }]]);
    });

    test('a delayed success sends one request and refreshes the list', async ({ page, mockApi }) => {
        let finish;
        const pending = new Promise(resolve => { finish = resolve; });
        mockApi.respond('PUT', binding, async () => {
            await pending;
            mockApi.respond('GET', list, { json: { conversations: [] } });
            return { json: {} };
        });
        const { trigger, table, dialog } = await openPanel(page, mockApi);
        await trigger.click();
        const submit = button(dialog, '解绑');
        const box = await submit.boundingBox();
        try {
            await submit.click();
            await expect.poll(() => mockApi.calls('PUT', binding).length).toBe(1);
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
            await expect(dialog).toBeVisible();
        } finally { finish(); }
        await expect(dialog).toBeHidden();
        await expect(page.getByRole('alert')).toContainText('已解除项目绑定');
        await expect(table).toContainText('暂无绑定对话');
        expect(mockApi.writes().map(({ method, path, query, body }) => [method, path, query, body]))
            .toEqual([['PUT', binding, '', { projectId: '' }]]);
    });
});

test.describe('project write permission without conversation write permission', () => {
    test.use({ appPermissions: ['project:read', 'project:write'] });
    test('unbind remains disabled', async ({ page, mockApi }) => {
        const { trigger, dialog } = await openPanel(page, mockApi);
        await expect(trigger).toBeDisabled();
        await expect(dialog).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
    });
});
