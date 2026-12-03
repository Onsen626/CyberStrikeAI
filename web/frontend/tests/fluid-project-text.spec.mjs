import { test, expect, label } from './fixtures.mjs';

const book = { id: 'library-notes', name: '图书目录', description: '第一册\n第二册📚' };
test.use({ authenticated: false });

for (const editing of [false, true]) {
    test(`${editing ? 'Edit' : 'Create'} library project keeps field identity, limits and draft cancellation`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width: editing ? 1440 : 390, height: 900 });
        const blocked = [];
        await page.route('**/*', route => {
            const req = route.request();
            if (req.method() === 'GET') return route.fallback();
            blocked.push(req.method() + ' ' + new URL(req.url()).pathname);
            return route.abort('blockedbyclient');
        });
        // Mount the real form without the project list, detail panels or backend.
        await page.addInitScript(project => { window.libraryBook = project; }, editing ? book : null);
        await page.route('**/static/app/?project-text', async route => {
            const response = await route.fetch();
            const html = await response.text();
            expect(html).toContain('/src/main.jsx');
            await route.fulfill({ response, body: html.replace('/src/main.jsx', '/tests/components/project-text-form.jsx') });
        });
        await page.goto('/static/app/?project-text');
        const trigger = page.getByRole('button', { name: '图书项目资料' });
        await trigger.click();
        const dialog = page.getByRole('dialog', { name: label(editing ? 'projects.modalEditTitle' : 'projects.modalNewTitle') });
        const name = dialog.getByRole('textbox', { name: /^项目名称/ });
        const description = dialog.getByRole('textbox', { name: label('projects.projectDescription'), exact: true });
        const id = await dialog.locator('form').getAttribute('id');
        await expect(name).toHaveAttribute('id', id + '-name');
        await expect(description).toHaveAttribute('id', id + '-description');
        await expect(name).toHaveValue(editing ? book.name : '');
        const initial = editing ? book.description : '';
        await expect(description).toHaveValue(initial);
        await expect(description).toHaveAccessibleDescription(label('projects.descriptionLengthHint'));
        await expect(description).toHaveAttribute('rows', '4');
        await expect(dialog.getByText(initial.length + '/4000', { exact: true })).toBeVisible();
        const originalHeight = (await description.boundingBox()).height;
        expect(originalHeight).toBe(90);
        await expect(name).toHaveAttribute('data-slot', 'input');
        await expect(description).toHaveAttribute('data-slot', 'textarea');
        const save = dialog.getByRole('button', { name: label(editing ? 'projects.saveChanges' : 'projects.createProject'), exact: true });
        for (const invalid of ['', ' ']) {
            await name.fill(invalid);
            await save.click();
            await expect(name).toHaveAccessibleErrorMessage(label('projects.enterProjectName'));
        }
        await name.fill('书'.repeat(121));
        await expect(name).toHaveValue('书'.repeat(120));
        await expect(name).toHaveAccessibleErrorMessage('');
        await name.press('Tab');
        await expect(description).toBeFocused();
        // The existing maxCount warns above 4000; the submit function truncates.
        // Retain the draft, including the excess character, without submitting it.
        await description.fill('书'.repeat(4000));
        const limit = dialog.getByText('4000/4000', { exact: true });
        await expect(limit).toBeVisible();
        const normalColor = await limit.evaluate(node => getComputedStyle(node).color);
        const draft = '书'.repeat(3999) + '📚';
        await description.fill(draft);
        await expect(description).toHaveValue(draft);
        const count = dialog.getByText('4001/4000', { exact: true });
        await expect(count).toBeVisible();
        await expect(count).not.toHaveCSS('color', normalColor);
        await name.focus();
        await count.click();
        await expect(description).toBeFocused();
        expect((await description.boundingBox()).height).toBe(originalHeight);
        await dialog.getByRole('button', { name: label('common.cancel', '取消'), exact: true }).click();
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        await trigger.press('Enter');
        await expect(name).toHaveValue(editing ? book.name : '');
        await expect(description).toHaveValue(initial);
        expect(blocked).toEqual([]);
        expect(mockApi.requests).toEqual([]);
    });
}
