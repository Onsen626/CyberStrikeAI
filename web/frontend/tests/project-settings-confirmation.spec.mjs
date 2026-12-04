import { expect, test } from '@playwright/test';

const button = (root, name) => root.getByRole('button', { name, exact: true });
const path = '/api/projects/library-notes';
const cases = [
    ['归档', '归档后默认不再出现在活跃列表，是否继续？', 'active', '确认', 'PUT', { status: 'archived' }],
    ['恢复为进行中', '恢复为 active？', 'archived', '确认', 'PUT', { status: 'active' }],
    ['删除项目', '确定删除该项目？事实将一并删除，对话将解除绑定。', 'active', '删除', 'DELETE', null],
];

async function openPanel(page, status, permissions = 'write&delete') {
    // Load only the real settings panel; never start the application shell.
    await page.route('**/static/app/?**', async route => {
        const response = await route.fetch();
        const entry = await response.text();
        expect(entry).toContain('/src/main.jsx');
        const html = entry.replace('/src/main.jsx', '/tests/components/project-settings-confirmation.jsx');
        await route.fulfill({ response, body: html });
    });
    await page.goto(`./?status=${status}&${permissions}`);
    await expect(page.locator('input').first()).toHaveValue('图书馆读书笔记');
}

for (const [title, description, status, ok, method, payload] of cases) {
    test(`${title} preserves the confirmation, request and feedback`, async ({ page }) => {
        const writes = [];
        let succeed = false;
        let release;
        const pending = new Promise(resolve => { release = resolve; });
        await page.route('**/api/**', async route => {
            const req = route.request(), url = new URL(req.url());
            writes.push([req.method(), url.pathname + url.search, req.postDataJSON()]);
            if (succeed) await pending;
            await route.fulfill(succeed ? { status: 204 } : { status: 409, json: { error: '示例项目保存失败' } });
        });
        await openPanel(page, status);
        const trigger = button(page, title);
        await trigger.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog.getByText(title, { exact: true })).toBeVisible();
        await expect(dialog.getByText(description, { exact: true })).toBeVisible();
        await button(dialog, '取消').click();
        await expect(dialog).toBeHidden();
        expect(writes).toEqual([]);

        await trigger.click();
        await button(dialog, ok).click();
        await expect(page.getByRole('alert')).toContainText('示例项目保存失败');
        await expect(dialog).toBeHidden();
        expect(await page.evaluate(() => window.projectEvents)).toEqual([]);

        succeed = true;
        await trigger.click();
        const confirm = button(dialog, ok);
        const box = await confirm.boundingBox();
        try {
            await confirm.click();
            await expect.poll(() => writes.length).toBe(2);
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
            await expect(dialog).toBeVisible();
        } finally { release(); }
        await expect(dialog).toBeHidden();
        await expect(page.getByRole('alert').filter({ hasText: method === 'DELETE' ? '删除项目' : '已保存' })).toBeVisible();
        expect(writes).toEqual([[method, path, payload], [method, path, payload]]);
        expect(await page.evaluate(() => window.projectEvents)).toEqual(
            method === 'DELETE' ? [['deleted', 'library-notes']] : [['changed']]);
    });

    test(`${title} uses the shared dialog and returns focus on mobile`, async ({ page }) => {
        const requests = [];
        await page.route('**/api/**', route => { requests.push(route.request().url()); return route.abort(); });
        await page.setViewportSize({ width: 390, height: 780 });
        await openPanel(page, status);
        await expect(page.locator('.project-form-grid')).toHaveCSS('grid-template-columns', /^\d+(?:\.\d+)?px$/);
        const trigger = button(page, title);
        await trigger.click();
        const dialog = page.getByRole('dialog', { name: title, exact: true });
        await expect(dialog).toHaveClass(/cs-fluid-confirm/);
        const box = await dialog.boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(390);
        await button(dialog, '取消').click();
        await expect(trigger).toBeFocused();
        expect(requests).toEqual([]);
    });
}

test('retains separate write and delete permissions', async ({ page }) => {
    await page.route('**/api/**', route => route.abort());
    for (const permission of ['', 'write', 'delete']) {
        await openPanel(page, 'active', permission);
        await expect(button(page, '归档')).toBeEnabled({ enabled: permission === 'write' });
        await expect(button(page, '删除项目')).toBeEnabled({ enabled: permission === 'delete' });
    }
});
