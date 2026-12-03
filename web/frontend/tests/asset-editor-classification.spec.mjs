import { expect, label, test, visit } from './fixtures.mjs';

const book = { id: 'library-classified', host: '古籍图书目录', title: '江南书目',
    status: 'active', environment: 'production', criticality: 'medium' };
const blank = { id: 'library-defaults', host: '方志图书目录', title: '地方志书目' };
const allowed = ['/api/auth/validate', '/api/notifications/summary', '/api/assets', '/api/projects'];
test.use({ appPermissions: ['auth:self', 'asset:read', 'asset:write', 'project:read'] });

for (const width of [1440, 390]) {
    test('library classifications preserve selection, clearing and cancellation at ' + width, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.route('**/*', route => {
            const req = route.request(), path = new URL(req.url()).pathname;
            if (req.method() === 'GET' && (!path.startsWith('/api/') || allowed.includes(path))) return route.fallback();
            mockApi.unexpected.push(req.method() + ' ' + req.url());
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', '/api/assets', { json: { assets: [book, blank], total: 2 } });
        mockApi.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
        const main = await visit(page, 'asset-library');
        const edit = host => main.getByRole('row').filter({ hasText: host }).getByRole('button', { name: '编辑', exact: true });
        await edit(book.host).press('Enter');
        const dialog = page.getByRole('dialog', { name: label('assets.editAssetTitle', '编辑资产') });
        const labels = [label('assets.status', '状态'), label('assets.environment', '环境'), label('assets.criticality', '重要性')];
        const fields = labels.map(name => dialog.getByRole('combobox', { name, exact: true }));
        const ids = ['status', 'environment', 'criticality'];
        for (const [i, field] of fields.entries()) {
            await expect(field).toHaveAttribute('id', ids[i]);
            await expect(field).toHaveText(['活跃', '生产', '一般'][i]);
            await expect(field).toHaveCSS('height', '32px');
        }
        const clear = i => dialog.locator('.semi-form-field').filter({ has: page.locator('#' + ids[i]) })
            .locator('.semi-select-clear, .asset-editor-choice-clear');
        await fields[0].hover();
        await expect(clear(0)).toHaveCount(0);
        await fields[0].focus();
        await page.keyboard.press('Tab');
        await expect(fields[1]).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(fields[2]).toBeFocused();
        const menu = dialog.getByRole('listbox');
        for (const [i, next] of ['停用', '测试', '核心'].entries()) {
            await fields[i].click();
            const option = menu.getByRole('option', { name: new RegExp(next + '$') });
            await expect(option).toBeVisible();
            await expect.poll(() => option.evaluate(el => {
                const box = el.getBoundingClientRect(), hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
                return box.left >= 0 && box.right <= innerWidth && el.contains(hit);
            })).toBe(true);
            await option.click();
            await expect(menu).toBeHidden();
            await expect(fields[i]).toHaveText(next);
        }
        for (const i of [1, 2]) {
            await fields[i].hover();
            await clear(i).click();
            await expect(fields[i]).toHaveText('—');
            await expect(clear(i)).toHaveCount(0);
        }

        // Exercise the original Enter → arrow → Enter flow without submitting the editor.
        await fields[1].press('Enter');
        await expect(menu).toBeVisible();
        await page.keyboard.press('ArrowDown');
        const highlighted = () => menu.evaluate((list, id) => {
            const trigger = document.getElementById(id);
            const active = trigger.getAttribute('aria-activedescendant');
            const focused = document.activeElement?.closest('[role="option"]');
            return (active && document.getElementById(active)?.textContent) ||
                (list.contains(focused) && focused.textContent) ||
                list.querySelector('[role="option"][data-highlighted]')?.textContent;
        }, ids[1]);
        const options = ['生产', '预发布', '测试', '开发', '其他'];
        await expect.poll(async () => options.includes((await highlighted())?.trim())).toBe(true);
        const start = (await highlighted()).trim();
        for (let i = 0; i < options.length - 1; i++) {
            if ((await highlighted())?.trim() === '开发') break;
            await page.keyboard.press('ArrowDown');
        }
        await expect.poll(async () => (await highlighted())?.trim()).toBe('开发');
        await page.keyboard.press('Enter');
        await expect(menu).toBeHidden();
        await expect(fields[1]).toHaveText('开发');
        console.log('keyboard environment after reopening and first arrow:', width, start);
        const triggerTags = await Promise.all(fields.map(field => field.evaluate(el => el.tagName)));
        const cancel = dialog.getByRole('button', { name: label('common.cancel', '取消'), exact: true });
        await cancel.press('Enter');
        await expect(dialog).toBeHidden();
        await expect(edit(book.host)).toBeFocused();
        await edit(book.host).press('Enter');
        for (const [i, field] of fields.entries()) await expect(field).toHaveText(['活跃', '生产', '一般'][i]);
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(edit(book.host)).toBeFocused();

        await edit(blank.host).press('Enter');
        for (const [i, field] of fields.entries()) await expect(field).toHaveText(['活跃', '—', '—'][i]);
        await cancel.press('Enter');
        await expect(dialog).toBeHidden();
        await expect(edit(blank.host)).toBeFocused();
        expect(mockApi.requests.every(r => r.method === 'GET' && allowed.includes(r.path))).toBe(true);
        expect(triggerTags).toEqual(['BUTTON', 'BUTTON', 'BUTTON']);
    });
}
