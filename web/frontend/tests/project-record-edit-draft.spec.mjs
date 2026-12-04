import { expect, label, PROJECT, test, visit } from './fixtures.mjs';

const facts = '/api/projects/' + PROJECT.id + '/facts';
const record = {
    id: 'edition-1', fact_key: 'catalog.edition', category: 'catalog', summary: '馆藏版本一',
    body: '书目正文', confidence: 'confirmed', confirmation_note: '已核对版本', pinned: true,
    related_vulnerability_id: '', incoming_links: [{ type: 'reference', from: 'catalog.index' }]
};
const button = (root, name) => root.getByRole('button', { name, exact: true });
for (const [width, colorScheme] of [[1440, 'light'], [390, 'dark']]) {
    test.describe(width + ' ' + colorScheme, () => {
        test.use({ viewport: { width, height: 900 }, colorScheme, appPermissions: ['auth:self', 'project:read', 'project:write'] });
        test('catalog display options preserve the full read query', async ({ page, mockApi }) => {
            mockApi.respond('GET', facts, { json: [record] });
            const main = await visit(page, 'projects?id=' + PROJECT.id + '&tab=facts');
            const toolbar = main.locator('.project-toolbar').filter({ has: page.getByRole('checkbox', { name: label('projects.hideDeprecated') }) });
            const hidden = toolbar.getByRole('checkbox', { name: label('projects.hideDeprecated'), exact: true });
            const sparse = toolbar.getByRole('checkbox', { name: label('projects.sparseOnly'), exact: true });
            const base = { limit: '200', include_link_counts: 'true' };
            const query = () => Object.fromEntries(new URLSearchParams(mockApi.calls('GET', facts).at(-1)?.query));
            await expect(hidden).toBeChecked();
            await expect(sparse).not.toBeChecked();
            await expect.poll(query).toEqual({ ...base, exclude_deprecated: 'true' });
            for (const [index, value] of ['note（备注）', '已确认'].entries()) {
                const select = toolbar.getByRole('combobox').nth(index);
                await expect(select).toContainText('全部');
                await select.press('Enter');
                await expect(select).toBeFocused();
                await page.getByRole('option').filter({ hasText: value }).click();
            }
            const filters = { ...base, category: 'note', confidence: 'confirmed' };
            await expect.poll(query).toEqual({ ...filters, exclude_deprecated: 'true' });
            await hidden.press('Space');
            await expect.poll(query).toEqual(filters);
            await toolbar.getByText(label('projects.sparseOnly'), { exact: true }).click();
            await expect(sparse).toBeChecked();
            await expect.poll(query).toEqual({ ...filters, sparse_only: 'true' });
            await sparse.press('Space');
            await expect.poll(query).toEqual(filters);
            expect(mockApi.writes()).toEqual([]);
            for (const option of [hidden, sparse]) await expect.soft(option).toHaveAttribute('data-slot', 'checkbox', { timeout: 250 });
        });
        test('edit a catalog record, retain failed draft, cancel and reopen original values', async ({ page, mockApi }) => {
            mockApi.respond('GET', facts, (_, url) => ({ json: url.searchParams.has('fact_key') ? record : [record] }));
            mockApi.fail('PUT', facts + '/' + record.id, '模拟书目更新失败');
            const main = await visit(page, 'projects?id=' + PROJECT.id + '&tab=facts');
            const edit = button(main.getByRole('row').filter({ hasText: record.fact_key }), label('common.edit'));
            await edit.press('Enter');
            const drawer = page.getByRole('dialog', { name: label('projects.editFact') });
            const key = drawer.getByPlaceholder('target/primary_domain', { exact: true });
            const summary = drawer.getByPlaceholder(/摘要：/);
            const note = drawer.getByPlaceholder(label('projects.confirmationNotePlaceholder', '说明为何把这条事实标为已确认'));
            const body = drawer.getByPlaceholder(/^##/);
            const links = drawer.getByPlaceholder(label('projects.factLinksPlaceholder'));
            const related = drawer.getByPlaceholder(label('projects.optional'), { exact: true });
            const pin = drawer.getByRole('checkbox', { name: label('projects.pinFact'), exact: true });
            const save = button(drawer, label('projects.saveChanges'));
            async function original() {
                await expect(key).toHaveValue(record.fact_key);
                await expect(summary).toHaveValue(record.summary);
                await expect(drawer.getByRole('combobox').first()).toContainText('catalog（自定义）');
                await expect(drawer.getByRole('combobox').last()).toContainText('已确认');
                await expect(body).toHaveValue(record.body);
                await expect(note).toHaveValue(record.confirmation_note);
                await expect(related).toHaveValue('');
                await expect(links).toHaveValue('reference: catalog.index');
                await expect(pin).toBeChecked();
            }
            await original();
            await expect(summary).toHaveAccessibleName('摘要：什么 + 在哪 + 如何验证');
            await expect.soft(summary).toHaveAttribute('data-slot', 'input', { timeout: 250 });
            await expect.soft(pin).toHaveAttribute('data-slot', 'checkbox', { timeout: 250 });
            await summary.fill('');
            await save.press('Enter');
            await expect(page.getByText(label('projects.factKeySummaryRequired'), { exact: true })).toBeVisible();
            await summary.fill('馆藏版本二');
            await note.fill('');
            await save.press('Enter');
            await expect(page.getByText(label('projects.confirmationNoteRequired', '升级为已确认需要审核说明'), { exact: true })).toBeVisible();
            expect(mockApi.writes()).toEqual([]);
            await note.fill('已看修订本');
            await body.fill('修订正文');
            await pin.press('Space');
            await save.press('Enter');
            await expect(page.getByText('模拟书目更新失败', { exact: true })).toBeVisible();
            await expect(summary).toHaveValue('馆藏版本二');
            await expect(note).toHaveValue('已看修订本');
            await expect(body).toHaveValue('修订正文');
            await expect(pin).not.toBeChecked();
            await button(drawer, label('common.cancel')).press('Enter');
            await expect(drawer).toBeHidden();
            await expect(edit).toBeFocused();
            await edit.press('Enter');
            await original();
            await page.keyboard.press('Escape');
            await expect(drawer).toBeHidden();
            expect(mockApi.writes().map(r => [r.method, r.path, r.status])).toEqual([['PUT', facts + '/' + record.id, 503]]);
            expect(mockApi.writes()[0].body).toMatchObject({ summary: '馆藏版本二', category: 'catalog', confidence: 'confirmed', pinned: false });
            const details = mockApi.calls('GET', facts).map(r => new URLSearchParams(r.query)).filter(q => q.has('fact_key'));
            expect(details.map(q => [q.get('fact_key'), q.get('include_links')])).toEqual(Array(2).fill([record.fact_key, 'true']));
        });
    });
}

for (const [width, colorScheme] of [[1440, 'light'], [390, 'dark']]) {
    test.describe(width + ' ' + colorScheme + ' complete form', () => {
        test.use({ viewport: { width, height: 900 }, colorScheme, appPermissions: ['auth:self', 'project:read', 'project:write'] });
        for (const confidence of ['confirmed', 'tentative']) test('Tab order for ' + confidence, async ({ page, mockApi }) => {
            const entry = { ...record, confidence };
            mockApi.respond('GET', facts, (_, url) => ({ json: url.searchParams.has('fact_key') ? entry : [entry] }));
            const main = await visit(page, 'projects?id=' + PROJECT.id + '&tab=facts');
            const edit = button(main.getByRole('row').filter({ hasText: entry.fact_key }), label('common.edit'));
            await edit.press('Enter');
            const dialog = page.getByRole('dialog', { name: label('projects.editFact') });
            const close = button(dialog, label('common.close'));
            const key = dialog.getByPlaceholder('target/primary_domain', { exact: true });
            await expect(key).toHaveValue(entry.fact_key);
            const note = dialog.getByPlaceholder(label('projects.confirmationNotePlaceholder', '说明为何把这条事实标为已确认'));
            await expect(note).toBeEnabled({ enabled: confidence === 'confirmed' });
            const stops = [
                close, key, dialog.getByRole('combobox').first(), dialog.getByPlaceholder(/摘要：/),
                dialog.getByRole('combobox').last(), dialog.getByPlaceholder(label('projects.optional'), { exact: true }),
                ...(confidence === 'confirmed' ? [note] : []), dialog.getByPlaceholder(/^##/),
                dialog.getByPlaceholder(label('projects.factLinksPlaceholder')), dialog.getByRole('checkbox'),
                button(dialog, label('common.cancel')), button(dialog, label('projects.saveChanges'))
            ];
            await expect(dialog).toBeFocused();
            for (const stop of [...stops, close]) {
                await page.keyboard.press('Tab');
                await expect(stop).toBeFocused();
            }
            for (const stop of [...stops].reverse()) {
                await page.keyboard.press('Shift+Tab');
                await expect(stop).toBeFocused();
            }
            await page.keyboard.press('Escape');
            await expect(edit).toBeFocused();
            expect(mockApi.writes()).toEqual([]);
        });
    });
}

test.describe('record selector keyboard behavior', () => {
    test.use({ appPermissions: ['auth:self', 'project:read', 'project:write'] });
    test('new catalog record keeps defaults after cancel', async ({ page, mockApi }) => {
        mockApi.respond('GET', facts, { json: [record] });
        const main = await visit(page, 'projects?id=' + PROJECT.id + '&tab=facts');
        const add = button(main, 'plus ' + label('projects.addFact'));
        const dialog = page.getByRole('dialog', { name: label('projects.addFact') });
        const summary = dialog.getByRole('textbox', { name: '摘要：什么 + 在哪 + 如何验证', exact: true });
        const pin = dialog.getByRole('checkbox', { name: label('projects.pinFact'), exact: true });
        for (let i = 0; i < 2; i++) {
            await add.press('Enter');
            await expect(summary).toHaveValue('');
            await expect(dialog.getByRole('combobox').first()).toContainText('note（备注）');
            await expect(dialog.getByRole('combobox').last()).toContainText('待确认');
            await expect(pin).not.toBeChecked();
            await summary.fill('新书目');
            await pin.press('Space');
            await expect(pin).toBeChecked();
            await button(dialog, label('common.cancel')).press('Enter');
            await expect(add).toBeFocused();
        }
        expect(mockApi.writes()).toEqual([]);
    });
    for (const location of ['list', 'editor']) for (const [index, field] of ['category', 'confidence'].entries()) {
        test(location + ' ' + field + ' keeps focus on the expanded selector', async ({ page, mockApi }) => {
            mockApi.respond('GET', facts, (_, url) => ({ json: url.searchParams.has('fact_key') ? record : [record] }));
            const main = await visit(page, 'projects?id=' + PROJECT.id + '&tab=facts');
            let root = main.locator('.project-toolbar').filter({ has: page.locator('.project-fact-checkbox') });
            if (location === 'editor') {
                await button(main.getByRole('row').filter({ hasText: record.fact_key }), label('common.edit')).press('Enter');
                root = page.getByRole('dialog', { name: label('projects.editFact') });
                await expect(root.getByPlaceholder(/摘要：/)).toHaveValue(record.summary);
            }
            const select = root.locator('[role=combobox]').nth(index);
            const popup = (location === 'editor' ? root : page).getByRole('listbox');
            const edit = button(main.getByRole('row').filter({ hasText: record.fact_key }), label('common.edit'));
            const shown = () => select.evaluate(el => el instanceof HTMLInputElement ? el.value : el.textContent);
            const readQueries = () => mockApi.calls('GET', facts).map(r => r.query);
            const initial = location === 'editor' ? ['catalog（自定义）', '已确认'][index] : '全部';
            const chosen = (location === 'editor' ? ['auth（认证）', '已确认'] : ['target（目标）', '待确认'])[index];
            await expect.poll(shown).toBe(initial);
            await select.press('Enter');
            await expect(popup.getByRole('option').first()).toBeVisible();
            await expect(select).toBeFocused();
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('Enter');
            await expect(select).toHaveAttribute('aria-expanded', 'false');
            await expect.poll(shown).toBe(chosen);
            await expect(select).toBeFocused();
            if (location === 'list') {
                await expect.poll(() => new URLSearchParams(readQueries().at(-1)).get(field)).toBe(['target', 'tentative'][index]);
            }
            const beforeCancel = readQueries();
            await select.press('Enter');
            await expect(popup.getByRole('option').first()).toBeVisible();
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('Escape');
            if (location === 'editor') {
                await expect(root).toBeHidden();
                await expect(edit).toBeFocused();
                await edit.press('Enter');
                await expect.poll(shown).toBe(initial);
            } else {
                await expect(select).toHaveAttribute('aria-expanded', 'false');
                await expect(select).toBeFocused();
                await expect.poll(shown).toBe(chosen);
                expect(readQueries()).toEqual(beforeCancel);
            }
            expect(mockApi.writes()).toEqual([]);
        });
    }
});
