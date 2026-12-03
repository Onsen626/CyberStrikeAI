import { test, expect, label } from './fixtures.mjs';

const book = { id: 'library-notes', name: '图书目录', description: '第一册\n第二册📚' };
test.use({ authenticated: false });

for (const editing of [false, true]) for (const width of [1440, 390]) for (const theme of ['light', 'dark']) {
    test(`${editing ? 'Edit' : 'Create'} library project: ${width}px ${theme}`, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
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
        // The isolated form uses the same theme selectors as ThemeProvider.
        await page.evaluate(theme => {
            document.documentElement.dataset.theme = theme;
            document.body.setAttribute('theme-mode', theme);
        }, theme);
        const trigger = page.getByRole('button', { name: '图书项目资料' });
        await trigger.click();
        const dialog = page.getByRole('dialog', { name: label(editing ? 'projects.modalEditTitle' : 'projects.modalNewTitle') });
        const name = dialog.getByRole('textbox', { name: /^项目名称/ });
        const description = dialog.getByRole('textbox', { name: label('projects.projectDescription'), exact: true });
        const id = await dialog.locator('form').getAttribute('id');
        const subtitle = dialog.getByText(label(editing ? 'projects.modalEditSubtitle' : 'projects.modalNewSubtitle'), { exact: true });
        await expect(subtitle).toBeVisible();
        await expect(subtitle).toHaveCSS('font-size', '12px');
        await expect(subtitle).toHaveCSS('line-height', '16px');
        await expect(subtitle).toHaveCSS('font-weight', '400');
        await expect(subtitle).toHaveCSS('color', theme === 'dark' ? 'rgb(146, 159, 181)' : 'rgb(115, 127, 147)');
        await info.attach('subtitle-rectangle', { body: JSON.stringify(await subtitle.boundingBox()), contentType: 'application/json' });
        await expect(name).toHaveAttribute('id', id + '-name');
        await expect(description).toHaveAttribute('id', id + '-description');
        await expect(name).toHaveValue(editing ? book.name : '');
        const initial = editing ? book.description : '';
        await expect(description).toHaveValue(initial);
        const hint = label('projects.descriptionLengthHint');
        const described = value => `${hint} ${value.length}/4000`;
        await expect(description).toHaveAccessibleDescription(described(initial));
        await expect(name).toHaveAttribute('aria-required', 'true');
        await expect(name).toHaveAccessibleDescription('');
        await expect(description).toHaveAccessibleName(label('projects.projectDescription'));
        await expect(description).not.toHaveAttribute('aria-required', 'true');
        await expect(description).toHaveAttribute('rows', '4');
        const initialCount = dialog.getByText(initial.length + '/4000', { exact: true });
        await expect(initialCount).toBeVisible();
        expect((await description.getAttribute('aria-describedby')).split(/\s+/)).toEqual([
            await dialog.getByText(hint, { exact: true }).getAttribute('id'),
            await initialCount.getAttribute('id')
        ]);
        const originalHeight = (await description.boundingBox()).height;
        expect(originalHeight).toBe(90);
        await expect(name).toHaveAttribute('data-slot', 'input');
        await expect(description).toHaveAttribute('data-slot', 'textarea');
        const save = dialog.getByRole('button', { name: label(editing ? 'projects.saveChanges' : 'projects.createProject'), exact: true });
        for (const invalid of ['', ' ']) {
            await name.fill(invalid);
            await save.click();
            await expect(name).toHaveAccessibleErrorMessage(label('projects.enterProjectName'));
            const errorId = await name.getAttribute('aria-errormessage');
            await expect(dialog.getByText(label('projects.enterProjectName'), { exact: true })).toHaveAttribute('id', errorId);
            await expect(name).toHaveAttribute('aria-invalid', 'true');
            await expect(description).not.toHaveAttribute('aria-invalid', 'true');
            await expect(description).toHaveAccessibleErrorMessage('');
            expect((await description.getAttribute('aria-describedby')).split(/\s+/)).not.toContain(errorId);
        }
        await name.fill('书'.repeat(121));
        await expect(name).toHaveValue('书'.repeat(120));
        await expect(name).toHaveAccessibleErrorMessage('');
        await expect(name).not.toHaveAttribute('aria-invalid', 'true');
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
        await expect(description).toHaveAccessibleDescription(described(draft));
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
