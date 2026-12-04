import { expect, test, visit } from './fixtures.mjs';

test.use({ appPermissions: ['skills:read', 'skills:write'] });
test('both controls link exactly their own visible error until corrected', async ({ page, mockApi }) => {
    const main = await visit(page, 'skills-management');
    await main.getByRole('button', { name: '新建技能' }).click();
    const dialog = page.getByRole('dialog', { name: '新建技能' });
    const name = dialog.getByRole('textbox', { name: /^目录名/ });
    const content = dialog.getByRole('textbox', { name: /^SKILL\.md 正文/ });
    const description = dialog.getByRole('textbox', { name: /^描述/ });
    await description.fill('普通书籍阅读记录');
    async function checkError(field, message) {
        const notice = dialog.getByRole('alert').filter({ hasText: message });
        await expect(notice).toBeVisible();
        const id = await notice.getAttribute('id');
        expect(id).toBeTruthy();
        await expect(field).toHaveAttribute('aria-invalid', 'true');
        await expect(field).toHaveAttribute('aria-errormessage', id);
        await expect(field).toHaveAccessibleDescription(message);
        await expect(field).toHaveAccessibleErrorMessage(message);
        return id;
    }
    async function checkClear(field, id) {
        await expect(field).not.toHaveAttribute('aria-invalid', 'true');
        await expect(field).not.toHaveAttribute('aria-errormessage', /.+/);
        await expect(field).toHaveAccessibleDescription('');
        expect((await field.getAttribute('aria-describedby') || '').split(/\s+/)).not.toContain(id);
        expect(await page.evaluate(id => !!document.getElementById(id), id)).toBe(false);
    }
    await name.fill('bad name');
    await content.fill('待整理的读书笔记');
    await content.clear();
    const nameError = '只允许小写字母、数字与连字符', contentError = '请输入正文';
    const id1 = await checkError(name, nameError), id2 = await checkError(content, contentError);
    expect(id1).not.toBe(id2);
    await name.fill('reading-notes');
    await checkClear(name, id1);
    await checkError(content, contentError);
    await content.fill('图书馆诗集的阅读笔记。');
    await checkClear(content, id2);
    await expect(dialog.getByRole('alert')).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
});
