import { test, expect, visit, label } from './fixtures.mjs';

const book = { id: 'library-book', host: '古籍书目记录', title: '春季目录' };
const projects = [{ id: 'reading-a', name: '地方志阅览室' }, { id: 'reading-b', name: '诗歌阅览室' }];
const chooser = label('assets.chooseProject');

for (const width of [1440, 390]) {
    test.describe('project binding draft at ' + width, () => {
        test.use({ appPermissions: ['auth:self', 'asset:read', 'asset:write', 'project:read'] });
        test('filters, clears, disables and cancels the draft without writing', async ({ page, mockApi }, testInfo) => {
            await page.setViewportSize({ width, height: 800 });
            mockApi.respond('GET', '/api/assets', { json: { assets: [book], total: 1 } });
            mockApi.respond('GET', '/api/projects', { json: { projects, total: projects.length } });
            const main = await visit(page, 'asset-library');
            const selectBook = main.getByRole('checkbox', { name: book.host, exact: true });
            const bind = main.getByRole('button', { name: label('assets.bindProject'), exact: true });
            await expect(bind).toBeDisabled();
            await selectBook.check();
            await bind.press('Enter');
            const dialog = page.getByRole('dialog', { name: label('assets.bindProjectTitle') });
            const combo = dialog.getByRole('combobox', { name: chooser });
            const toggle = dialog.getByRole('switch');
            const cancel = dialog.getByRole('button', { name: label('common.cancel'), exact: true });
            await expect(dialog).toBeFocused();
            const toggleLabel = dialog.getByText('解除项目绑定', { exact: true });
            await toggleLabel.click();
            await expect(toggle).toHaveAttribute('aria-checked', 'false');
            const track = await toggleLabel.locator('..').evaluate(el => {
                const r = el.firstElementChild.getBoundingClientRect();
                return [r.width, r.height];
            });
            expect(track).toEqual([26, 16]);
            await toggle.press('Enter');
            await expect(toggle).toHaveAttribute('aria-checked', 'false');
            await expect(toggle).toHaveAccessibleName('解除项目绑定', { timeout: 1500 });
            const count = dialog.getByText('将更新 1 个资产', { exact: true });
            await expect(count).toBeVisible();
            await expect(count).toHaveCSS('font-size', '14px');
            await expect(count).toHaveCSS('line-height', '20px');
            const hint = dialog.getByText(label('assets.bindProjectHint'), { exact: true });
            await expect(hint).toHaveCSS('font-size', '12px');
            await expect(hint).toHaveCSS('line-height', '16px');
            expect((await combo.locator('..').boundingBox()).width).toBe(width === 1440 ? 472 : 342);
            await expect(combo).toHaveValue('');
            await combo.click();
            const menu = page.getByRole('listbox', { includeHidden: true });
            await expect(menu).toBeVisible();
            const choice = menu.getByText(projects[0].name, { exact: true });
            const measure = () => choice.evaluate(el => {
                const box = el.getBoundingClientRect();
                const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
                return { x: box.x, width: box.width, hit: el.contains(hit), inDialog: !!el.closest('[role="dialog"]') };
            });
            await expect.poll(async () => {
                const { x, width: w } = await measure();
                return x >= 0 && x + w <= width;
            }).toBe(true);
            const placement = await measure();
            console.log('project popup:', JSON.stringify(placement));
            await testInfo.attach('menu-placement', { body: JSON.stringify(placement), contentType: 'application/json' });
            expect(placement.x).toBeGreaterThanOrEqual(0);
            expect(placement.x + placement.width).toBeLessThanOrEqual(width);
            expect(placement.hit).toBe(true);
            expect(placement.inDialog).toBe(true);
            await choice.click();
            await expect(combo).toHaveValue(projects[0].name);
            await expect(combo).toBeFocused();
            await toggle.press('Space');
            await expect(toggle).toHaveAttribute('aria-checked', 'true');
            await expect(combo).toBeDisabled();
            await expect(combo).toHaveValue(projects[0].name);
            await toggle.press('Space');
            await expect(toggle).toHaveAttribute('aria-checked', 'false');
            await expect(combo).toHaveValue(projects[0].name);
            await expect(combo).toBeEnabled();
            await dialog.getByRole('button', { name: label('assets.clearSelection'), exact: true }).click();
            await expect(combo).toHaveValue('');
            await expect(combo).toBeFocused();

            await combo.press('ArrowDown');
            await expect(menu).toBeVisible();
            await combo.fill('诗歌');
            await expect(menu.getByText(projects[0].name)).toHaveCount(0);
            await expect(menu.getByText(projects[1].name)).toBeVisible();
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('Enter');
            await expect(combo).toHaveValue(projects[1].name);
            await cancel.press('Enter');
            await expect(dialog).toBeHidden();
            await expect(bind).toBeFocused();
            await expect(selectBook).toBeChecked();
            await bind.press('Enter');
            await expect(combo).toHaveValue('');
            await expect(toggle).toHaveAttribute('aria-checked', 'false');

            await expect(combo).toHaveAttribute('aria-expanded', 'false');
            await combo.press('Enter');
            await expect(menu).toBeVisible({ timeout: 2500 });
            await expect(combo).toBeFocused();
            await page.keyboard.type('诗歌');
            await expect(combo).toHaveValue('诗歌');
            await expect(menu.getByText(projects[0].name)).toHaveCount(0);
            await expect(menu.getByText(projects[1].name)).toBeVisible();
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('Enter');
            await expect(combo).toHaveValue(projects[1].name);
            await expect(menu).toBeHidden();
            await expect(combo).toBeFocused();
            await cancel.press('Enter');
            await expect(dialog).toBeHidden();
            await expect(bind).toBeFocused();

            await bind.press('Enter');
            await expect(combo).toHaveValue('');
            // No project is set: exercise only local required-field feedback.
            await dialog.getByRole('button', { name: label('assets.confirmBinding'), exact: true }).press('Enter');
            await expect(dialog.getByText(label('assets.selectProjectRequired'), { exact: true })).toBeVisible();
            await cancel.press('Enter');
            await expect(bind).toBeFocused();
            expect(mockApi.requests.every(r => r.method === 'GET' &&
                ['/api/auth/validate', '/api/notifications/summary', '/api/assets', '/api/projects'].includes(r.path))).toBe(true);
        });
    });
}

test.describe('project binding permission', () => {
    test.use({ appPermissions: ['auth:self', 'asset:read', 'project:read'] });
    test('a reader does not see the project binding button', async ({ page, mockApi }) => {
        mockApi.respond('GET', '/api/assets', { json: { assets: [book], total: 1 } });
        const main = await visit(page, 'asset-library');
        await main.getByRole('checkbox', { name: book.host, exact: true }).check();
        await expect(main.getByRole('button', { name: label('assets.bindProject'), exact: true })).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
    });
});
