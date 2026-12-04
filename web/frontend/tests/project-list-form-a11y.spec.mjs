import { expect, label, test, visit } from './fixtures.mjs';

const selected = { id: 'library-catalog', name: '馆藏目录', status: 'active' };
const book = { id: 'library-poetry', name: '诗集目录', description: '第一册\n第二册📚', status: 'active' };
const collection = '/api/projects';

test.use({ appPermissions: ['auth:self', 'project:read', 'project:write'] });

async function openDirectory(page, mockApi, hasBooks) {
    const blocked = [];
    const list = hasBooks ? [selected, book] : [];
    const reads = new Map([
        [collection, { projects: list, total: list.length }],
        [collection + '/dashboard-summary', {}],
        ...(hasBooks ? [[collection + '/' + selected.id, selected], [collection + '/' + selected.id + '/stats', {}]] : [])
    ]);
    for (const [path, json] of reads) mockApi.respond('GET', path, { json });
    const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', ...reads.keys()]);
    // This guard runs before the shared mock: no writes or unrelated panel reads reach the server.
    await page.route('**/api/**', route => {
        const request = route.request(), path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && allowed.has(path)) return route.fallback();
        blocked.push(request.method() + ' ' + path);
        return route.abort('blockedbyclient');
    });
    // The directory selects its first book when populated. A non-panel tab key
    // leaves that automatic selection intact without mounting any of its panels.
    const main = await visit(page, hasBooks ? 'projects?tab=directory' : 'projects');
    const hash = '#/projects' + (hasBooks ? '?tab=directory&id=' + selected.id : '');
    await expect(page).toHaveURL(url => url.hash === hash);
    return { main, hash, blocked, allowed };
}

for (const editing of [false, true]) {
    test(`${editing ? 'row edit' : 'header create'} exposes only the matching project field descriptions and error`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width: editing ? 390 : 1440, height: 900 });
        await page.emulateMedia({ colorScheme: editing ? 'dark' : 'light' });
        const { main, hash, blocked, allowed } = await openDirectory(page, mockApi, editing);
        const table = main.getByRole('table', { name: label('projects.projectList') });
        const trigger = editing
            ? table.getByRole('row').filter({ hasText: book.name }).getByRole('button', { name: label('common.edit'), exact: true })
            : main.getByRole('button', { name: label('projects.newProjectCta'), exact: true });
        const dialog = page.getByRole('dialog', { name: label(editing ? 'projects.modalEditTitle' : 'projects.modalNewTitle') });
        const name = dialog.getByRole('textbox', { name: /^项目名称/ });
        const description = dialog.getByRole('textbox', { name: label('projects.projectDescription'), exact: true });
        const hint = label('projects.descriptionLengthHint');
        const expectedCount = value => `${value.length}/4000`;
        const checkDescription = async value => {
            await expect(description).toHaveValue(value);
            const count = dialog.getByText(expectedCount(value), { exact: true });
            await expect(description).toHaveAccessibleDescription(`${hint} ${expectedCount(value)}`);
            expect((await description.getAttribute('aria-describedby')).split(/\s+/)).toEqual([
                await dialog.getByText(hint, { exact: true }).getAttribute('id'), await count.getAttribute('id')
            ]);
            return count;
        };
        const cancel = dialog.getByRole('button', { name: label('common.cancel'), exact: true });
        const initial = editing ? book.description : '';
        await trigger.press('Enter');
        await expect(dialog.getByText(label(editing ? 'projects.modalEditSubtitle' : 'projects.modalNewSubtitle'), { exact: true })).toBeVisible();
        await expect(name).toHaveValue(editing ? book.name : '');
        await expect(name).toHaveAttribute('aria-required', 'true');
        await expect(name).toHaveAccessibleDescription('');
        await expect(description).not.toHaveAttribute('aria-required', 'true');
        await checkDescription(initial);

        // Only submit while the required name is invalid. The API guard still
        // aborts the request if a regression lets this through.
        await name.fill(editing ? ' ' : '');
        await dialog.getByRole('button', { name: label(editing ? 'projects.saveChanges' : 'projects.createProject'), exact: true }).click();
        const message = label('projects.enterProjectName');
        await expect(name).toHaveAttribute('aria-invalid', 'true');
        await expect(name).toHaveAccessibleErrorMessage(message);
        const id = await name.getAttribute('aria-errormessage');
        await expect(dialog.getByText(message, { exact: true })).toHaveAttribute('id', id);
        await expect(description).toHaveAccessibleErrorMessage('');
        await expect(description).not.toHaveAttribute('aria-invalid', 'true');
        await description.fill('未保存的阅读札记📚');
        const count = await checkDescription('未保存的阅读札记📚');
        await name.focus();
        await count.click();
        await expect(description).toBeFocused();
        await cancel.press('Enter');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        await expect(page).toHaveURL(url => url.hash === hash);

        await trigger.press('Enter');
        await expect(name).toHaveValue(editing ? book.name : '');
        await expect(name).toHaveAccessibleErrorMessage('');
        await checkDescription(initial);
        await cancel.press('Enter');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(blocked).toEqual([]);
        expect(mockApi.requests.every(r => r.method === 'GET' && allowed.has(r.path))).toBe(true);
        expect(mockApi.writes()).toEqual([]);
    });
}
