import { expect, label, test, visit } from './fixtures.mjs';

const book = { id: 'library-keyboard', host: '图书阅览室目录', title: '春季馆藏',
    status: 'active', environment: 'production', criticality: 'medium' };
const reads = ['/api/auth/validate', '/api/notifications/summary', '/api/assets', '/api/projects'];
test.use({ appPermissions: ['auth:self', 'asset:read', 'asset:write', 'project:read'] });

for (const width of [1440, 390]) {
    for (const opening of ['mouse', 'keyboard']) {
        test('environment retains first ArrowDown after ' + opening + ' reopen at ' + width, async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 850 });
            await page.route('**/*', route => {
                const req = route.request(), path = new URL(req.url()).pathname;
                if (req.method() === 'GET' && (!path.startsWith('/api/') || reads.includes(path))) return route.fallback();
                mockApi.unexpected.push(req.method() + ' ' + req.url());
                return route.abort('blockedbyclient');
            });
            mockApi.respond('GET', '/api/assets', { json: { assets: [book], total: 1 } });
            mockApi.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
            const main = await visit(page, 'asset-library');
            const edit = main.getByRole('row').filter({ hasText: book.host }).getByRole('button', { name: '编辑', exact: true });
            await edit.press('Enter');
            const dialog = page.getByRole('dialog', { name: label('assets.editAssetTitle', '编辑资产') });
            const environment = dialog.getByRole('combobox', { name: label('assets.environment', '环境'), exact: true });
            const menu = dialog.getByRole('listbox');
            await environment.click();
            await menu.getByRole('option', { name: /测试$/ }).click();
            await expect(menu).toBeHidden();
            await expect(environment).toHaveText('测试');

            await environment.hover();
            const triggerBox = await environment.boundingBox();
            await page.mouse.click(triggerBox.x + triggerBox.width - 16, triggerBox.y + triggerBox.height / 2);
            await expect(environment).toHaveText('—');
            await expect(menu).toBeHidden();

            if (opening === 'mouse') await environment.click();
            else await environment.press('Enter');
            await expect(menu).toBeVisible();
            await expect(menu.getByRole('option', { selected: true })).toHaveCount(0);
            const highlighted = () => environment.evaluate(trigger => {
                const list = document.getElementById(trigger.getAttribute('aria-controls'));
                const active = document.getElementById(trigger.getAttribute('aria-activedescendant'));
                const focused = document.activeElement?.closest('[role="option"]');
                return (active || (list?.contains(focused) ? focused : null)
                    || list?.querySelector('[role="option"][data-highlighted]'))?.textContent.trim() || null;
            });
            const before = await highlighted();
            await page.keyboard.press('ArrowDown');
            console.log('environment highlight:', JSON.stringify({ width, opening, before, after: await highlighted() }));
            await expect.poll(highlighted, { timeout: 2000 }).toBe('开发');
            expect(before).toBe('测试');
            await page.keyboard.press('Enter');
            await expect(environment).toHaveText('开发');
            await expect(menu).toBeHidden();
            await dialog.getByRole('button', { name: label('common.cancel', '取消'), exact: true }).press('Enter');
            await expect(dialog).toBeHidden();
            await expect(edit).toBeFocused();
            expect(mockApi.requests.every(r => r.method === 'GET' && reads.includes(r.path))).toBe(true);
        });
    }
}
