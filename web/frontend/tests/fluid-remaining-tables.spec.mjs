import { test, expect, label, visit, paginationLabel } from './fixtures.mjs';

test('skills statistics keep the existing row order and paginate the loaded list in Fluid', async ({ page, mockApi }) => {
    const stats = Array.from({ length: 25 }, (_, index) => ({
        skill_name: `统计示例 ${String(index + 1).padStart(2, '0')}`, total_calls: 1, success_calls: 1
    }));
    mockApi.respond('GET', '/api/skills/stats', { json: { stats, total_skills: 25 } });
    const main = await visit(page, 'skills-monitor');
    const table = main.getByRole('table', { name: '按技能统计' });
    await expect(table.getByRole('row')).toHaveCount(21);
    await expect(table.getByText('统计示例 01', { exact: true })).toBeVisible();
    const before = mockApi.calls('GET', '/api/skills/stats').length;
    await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
    await expect(table.getByRole('row')).toHaveCount(6);
    await expect(table.getByText('统计示例 21', { exact: true })).toBeVisible();
    await expect(table.getByText('统计示例 01', { exact: true })).toHaveCount(0);
    expect(mockApi.calls('GET', '/api/skills/stats')).toHaveLength(before);
    const size = main.getByRole('combobox').filter({ hasText: /^每页条数：/ });
    await size.click();
    await page.getByRole('option', { name: /每页条数：10$/ }).click();
    await expect(main.getByRole('button', { name: paginationLabel('page', 3), exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(table.getByRole('row')).toHaveCount(6);
    await expect(table.getByText('统计示例 21', { exact: true })).toBeVisible();
    const refresh = main.getByRole('button', { name: '刷新', exact: true });
    mockApi.respond('GET', '/api/skills/stats', { json: { stats: stats.slice(0, 5), total_skills: 5 } });
    await refresh.click();
    await expect(table.getByText('统计示例 01', { exact: true })).toBeVisible();
    await expect(table.getByRole('row')).toHaveCount(6);
    mockApi.respond('GET', '/api/skills/stats', { json: { stats, total_skills: 25 } });
    await refresh.click();
    await expect(main.getByRole('button', { name: paginationLabel('page', 1), exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(table.getByRole('row')).toHaveCount(11);
    expect(mockApi.writes()).toEqual([]);
});

test('audit table retains server pages and row detail without writes', async ({ page, mockApi }) => {
    const first = { id: 'fixture-audit-one', message: '示例审计首页' };
    const second = { id: 'fixture-audit-two', message: '示例审计第二页' };
    mockApi.respond('GET', '/api/audit/meta', { json: { retention_days: 30 } });
    mockApi.respond('GET', '/api/audit/summary', { json: { total: 21 } });
    mockApi.respond('GET', '/api/audit/logs', (_, url) => ({
        json: { total: 21, logs: [url.searchParams.get('page') === '2' ? second : first] }
    }));
    mockApi.respond('GET', '/api/audit/logs/fixture-audit-two', { json: { log: { ...second, actor: '示例操作者' } } });
    const main = await visit(page, 'settings?section=audit');
    const table = main.getByRole('table', { name: label('settingsAudit.title', '日志审计'), exact: true });
    await expect(table.getByRole('cell', { name: first.message, exact: true })).toBeVisible();
    await main.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
    const log = table.getByRole('cell', { name: second.message, exact: true });
    await expect(log).toBeVisible();
    await expect(table.getByRole('cell', { name: first.message, exact: true })).toHaveCount(0);
    expect(new URLSearchParams(mockApi.calls('GET', '/api/audit/logs').at(-1).query).get('page_size')).toBe('20');
    await log.click();
    const drawer = page.getByRole('dialog').filter({
        has: page.getByRole('heading', { name: /^审计详情/ })
    });
    await expect(drawer).toHaveClass(/cs-fluid-drawer/);
    await expect(drawer.getByText('示例操作者', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeVisible();
    await drawer.getByRole('button', { name: label('common.close', '关闭'), exact: true }).click();
    await expect(drawer).toBeHidden();
    await expect(log).toBeVisible();
    expect(mockApi.writes()).toEqual([]);
});

test.describe('with skill edit permission', () => {
    test.use({ appPermissions: ['auth:self', 'skills:read', 'skills:write'] });

    test('new skills drawer uses Fluid and preserves cancel and focus return', async ({ page, mockApi }) => {
        const main = await visit(page, 'skills-management');
        const create = main.getByRole('button', { name: '新建技能', exact: true });
        await create.press('Enter');
        const dialog = page.getByRole('dialog', { name: '新建技能', exact: true });
        await expect(dialog).toHaveClass(/cs-fluid-drawer/);
        await expect(dialog).toHaveCSS('width', '720px');
        await dialog.getByRole('textbox', { name: /^目录名/ }).fill('demo-notes');
        await dialog.getByRole('button', { name: '取消', exact: true }).click();
        await expect(dialog).toBeHidden();
        await expect(create).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
    });
});

test.describe('with knowledge edit permission', () => {
    test.use({ appPermissions: ['auth:self', 'knowledge:read', 'knowledge:write'] });

    test('knowledge edit drawer preloads an existing document and updates the same record', async ({ page, mockApi }) => {
        const item = { id: 'demo-notes', category: '说明', title: '项目笔记', content: '原有文档内容' };
        const path = '/api/knowledge/items/demo-notes';
        mockApi.respond('GET', '/api/knowledge/items', { json: { items: [item], total: 1 } });
        mockApi.respond('PUT', path, { json: { ...item, title: '修改后的笔记' } });

        const main = await visit(page, 'knowledge-management');
        const row = main.getByRole('row').filter({ hasText: item.title });
        await row.getByRole('button', { name: label('common.edit', '编辑'), exact: true }).click();
        const dialog = page.getByRole('dialog', { name: '编辑知识项', exact: true });
        await expect(dialog).toHaveClass(/cs-fluid-drawer/);
        await expect(dialog.getByRole('textbox', { name: /分类/ })).toHaveValue(item.category);
        await expect(dialog.getByRole('textbox', { name: /内容/ })).toHaveValue(item.content);
        const title = dialog.getByRole('textbox', { name: /标题/ });
        await expect(title).toHaveValue(item.title);
        await title.fill('修改后的笔记');
        await dialog.getByRole('button', { name: '确定', exact: true }).click();
        await expect(dialog).toBeHidden();
        expect(mockApi.writes().map(({ method, path, body }) => ({ method, path, body }))).toEqual([{
            method: 'PUT', path, body: { category: item.category, title: '修改后的笔记', content: item.content }
        }]);
    });

    test('knowledge editor preserves the draft on failure and exact submit payload', async ({ page, mockApi }) => {
        const main = await visit(page, 'knowledge-management');
        await main.getByRole('button', { name: /^(plus )?新增知识$/ }).click();
        const dialog = page.getByRole('dialog', { name: '新增知识项', exact: true });
        await expect(dialog).toHaveClass(/cs-fluid-drawer/);
        const submit = dialog.getByRole('button', { name: '确定', exact: true });
        await submit.click();
        await expect(dialog.getByText('请输入标题', { exact: true })).toBeVisible();
        expect(mockApi.writes()).toEqual([]);
        await dialog.getByRole('textbox', { name: /分类/ }).fill('说明');
        await dialog.getByRole('textbox', { name: /标题/ }).fill('演示资料');
        const content = dialog.getByRole('textbox', { name: /内容/ });
        await content.fill('普通文档内容');
        mockApi.fail('POST', '/api/knowledge/items', '示例保存失败');
        await submit.click();
        await expect(page.getByText('示例保存失败', { exact: true })).toBeVisible();
        await expect(content).toHaveValue('普通文档内容');

        let finish;
        mockApi.respond('POST', '/api/knowledge/items', () => new Promise(resolve => { finish = resolve; }));
        await submit.click();
        try {
            await expect(submit).toBeDisabled();
            await expect.poll(() => mockApi.calls('POST', '/api/knowledge/items').length).toBe(2);
            await page.mouse.click(24, 80);
            await expect(dialog).toBeVisible();
        } finally {
            finish?.({ json: { id: 'ordinary-document' } });
        }
        await expect(dialog).toBeHidden();
        expect(mockApi.calls('POST', '/api/knowledge/items').map(call => call.body)).toEqual(Array(2).fill({
            category: '说明', title: '演示资料', content: '普通文档内容'
        }));
    });
});

test.describe('with file edit permission', () => {
    test.use({ appPermissions: ['auth:self', 'files:read', 'files:write'] });

    test('file list opens and cancels the folder drawer without a write', async ({ page, mockApi }) => {
        const main = await visit(page, 'chat-files');
        await expect(main.getByRole('table', { name: label('chatFilesPage.listTitle', '附件列表'), exact: true })).toBeVisible();
        const create = main.getByRole('button', { name: /^(plus )?新建文件夹$/ });
        await create.click();
        const dialog = page.getByRole('dialog', { name: '新建文件夹', exact: true });
        await expect(dialog).toHaveClass(/cs-fluid-drawer/);
        await dialog.getByRole('textbox').fill('资料');
        await dialog.getByRole('button', { name: '取消', exact: true }).click();
        await expect(dialog).toBeHidden();
        await expect(create).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
    });
});
