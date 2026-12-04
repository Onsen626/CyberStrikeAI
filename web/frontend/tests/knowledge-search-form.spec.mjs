import { expect, test, visit } from './fixtures.mjs';

test.use({ appPermissions: ['knowledge:read'] });

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(width + 'px ' + theme + ': library query validation, submission and dismissal', async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        const endpoint = '/api/knowledge/search';
        mockApi.respond('POST', endpoint, { json: { results: [{ id: 'book', title: '馆藏目录', score: 0.75 }] } });
        const main = await visit(page, 'knowledge-management');
        const open = main.getByRole('button', { name: '检索测试', exact: true });
        const size = el => el.evaluate(n => [n.offsetWidth, n.offsetHeight]);
        expect(await size(open)).toEqual([80, 32]);
        await open.press('Enter');
        const dialog = page.getByRole('dialog', { name: '知识检索测试' });
        const query = dialog.getByRole('textbox', { name: '检索语句', exact: true });
        const submit = dialog.getByRole('button', { name: '检索', exact: true });
        await expect(query).toBeVisible();
        expect(await size(submit)).toEqual([52, 32]);
        const formWidth = width === 1440 ? 672 : 342;
        const geometry = await dialog.locator('form').evaluate(form => {
            const top = form.getBoundingClientRect().top;
            return ['label', 'input', 'button'].map(selector => {
                const box = form.querySelector(selector).getBoundingClientRect();
                return [box.height, box.top - top];
            });
        });
        expect(geometry[0]).toEqual([20, 12]);
        expect(geometry[2]).toEqual([32, 80]);
        await query.focus();
        await page.keyboard.press('Tab');
        await expect(submit).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(query).toBeFocused();
        // The shared text control shows its keyboard outline outside the field.
        await expect(query).toHaveCSS('outline-offset', '2px', { timeout: 1000 });
        await expect(query).toHaveCSS('outline-style', 'solid');
        expect(await size(query)).toEqual([formWidth, 32]);
        await page.keyboard.press('Tab');
        await submit.press('Space');
        const error = dialog.getByRole('alert').filter({ hasText: '请输入检索语句' });
        await expect(error).toBeVisible();
        const errorId = await error.getAttribute('id');
        expect(errorId).toBeTruthy();
        await expect(query).toHaveAttribute('aria-errormessage', errorId);
        await expect(query).toHaveAccessibleErrorMessage('请输入检索语句');
        expect(mockApi.writes()).toEqual([]);
        await query.fill('图书目录');
        await query.press('Enter');
        await expect(dialog.getByText('馆藏目录', { exact: true })).toBeVisible();
        await expect(dialog.getByText('相似度 0.750')).toBeVisible();
        expect(mockApi.writes().map(({ method, path, body }) => [method, path, body]))
            .toEqual([['POST', endpoint, { query: '图书目录', topK: 5 }]]);
        await dialog.getByRole('button').first().click();
        await expect(dialog).toBeHidden();
        await expect(open).toBeFocused();
    });
}
