import { test, expect, visit, UI_PERMISSIONS } from './fixtures.mjs';

const folder = { id: 'demo-notes', name: 'demo-notes', description: '示例文档' };

test.describe('skills editor with fixture data', () => {
    test.use({ appPermissions: [...UI_PERMISSIONS, 'skills:write'] });

    test('create validates, preserves a failed draft, and submits once before success feedback', async ({ page, mockApi }) => {
        const main = await visit(page, 'skills-management');
        await main.getByRole('button', { name: '新建技能' }).click();
        const dialog = page.getByRole('dialog', { name: '新建技能' });
        const name = dialog.getByRole('textbox', { name: /^目录名\s*\*?$/ });
        const description = dialog.getByRole('textbox', { name: /^描述\s*\*?$/ });
        const content = dialog.getByRole('textbox', { name: /^SKILL\.md 正文\s*\*?$/ });
        const save = dialog.getByRole('button', { name: '确定', exact: true });
        await expect(name).toHaveCSS('height', '36px');
        await name.focus();
        await page.keyboard.press('Tab');
        await expect(description).toBeFocused();
        await name.fill('bad name');
        await description.fill('  示例文档  ');
        await content.fill('# 示例文档');
        await save.click();
        await expect(dialog.getByText('只允许小写字母、数字与连字符')).toBeVisible();
        expect(mockApi.calls('POST', '/api/skills')).toHaveLength(0);

        await name.fill('demo-notes');
        mockApi.fail('POST', '/api/skills', '创建未完成');
        await save.click();
        await expect(page.getByText('创建未完成', { exact: true })).toBeVisible();
        await expect(content).toHaveValue('# 示例文档');

        let complete;
        const response = new Promise(resolve => { complete = resolve; });
        mockApi.respond('POST', '/api/skills', () => response);
        await save.click();
        try {
            await expect(save).toBeDisabled();
            expect(mockApi.calls('POST', '/api/skills')).toHaveLength(2);
        } finally {
            complete({ json: folder });
        }
        await expect(dialog).toBeHidden();
        await expect(page.getByText('技能已创建', { exact: true })).toBeVisible();
        expect(mockApi.calls('POST', '/api/skills').map(entry => entry.body)).toEqual(Array(2).fill({
            name: 'demo-notes', description: '示例文档', content: '# 示例文档'
        }));
    });

    test('cancel discards the form without writing and reopens an empty draft', async ({ page, mockApi }) => {
        const main = await visit(page, 'skills-management');
        const create = main.getByRole('button', { name: '新建技能' });
        await create.click();
        const dialog = page.getByRole('dialog', { name: '新建技能' });
        await dialog.getByRole('textbox', { name: /^目录名\s*\*?$/ }).fill('example');
        await dialog.getByRole('button', { name: '取消', exact: true }).click();
        await expect(dialog).toBeHidden();
        expect(mockApi.writes()).toEqual([]);
        await create.click();
        await expect(dialog.getByRole('textbox', { name: /^目录名\s*\*?$/ })).toHaveValue('');
    });

    test('choose and edit an ordinary document from the keyboard', async ({ page, mockApi }) => {
        mockApi.respond('GET', '/api/skills', { json: { skills: [folder], total: 1 } });
        mockApi.respond('GET', '/api/skills/demo-notes/files', { json: { files: ['SKILL.md', 'notes.md'] } });
        mockApi.respond('GET', '/api/skills/demo-notes/file', { json: { content: '# 初始文本' } });
        mockApi.respond('PUT', '/api/skills/demo-notes/file', { json: {} });
        const main = await visit(page, 'skills-management');
        await main.getByRole('button', { name: '详情', exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'demo-notes' });
        const file = dialog.getByRole('button', { name: 'notes.md', exact: true });
        await expect(file).toBeVisible();
        await file.focus();
        await page.keyboard.press('Enter');
        await expect(file).toHaveAttribute('aria-pressed', 'true');
        const editor = dialog.getByRole('textbox', { name: 'notes.md', exact: true });
        await expect(editor).toHaveValue('# 初始文本');
        await editor.fill('# 更新的说明');
        await dialog.getByRole('button', { name: '保存', exact: true }).click();
        await expect(page.getByText('文件已保存', { exact: true })).toBeVisible();
        expect(mockApi.calls('PUT', '/api/skills/demo-notes/file').map(entry => entry.body)).toEqual([
            { path: 'notes.md', content: '# 更新的说明' }
        ]);
    });
});

test('read-only users can read a file without editing it', async ({ page, mockApi }) => {
    mockApi.respond('GET', '/api/skills', { json: { skills: [folder], total: 1 } });
    mockApi.respond('GET', '/api/skills/demo-notes/files', { json: { files: ['notes.md'] } });
    mockApi.respond('GET', '/api/skills/demo-notes/file', { json: { content: '# 只读文档' } });
    const main = await visit(page, 'skills-management');
    await expect(main.getByRole('button', { name: '新建技能' })).toHaveCount(0);
    await main.getByRole('button', { name: '详情', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'demo-notes' });
    await dialog.getByRole('button', { name: 'notes.md', exact: true }).click();
    await expect(dialog.getByRole('textbox', { name: 'notes.md', exact: true })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: '保存', exact: true })).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
});
