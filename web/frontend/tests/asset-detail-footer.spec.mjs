import { expect, label, test, visit } from './fixtures.mjs';

const catalog = { id: 'library-footer', host: '地方志馆藏目录', project_id: 'reading-room', project_name: '图书馆阅览室' };
const factsPath = '/api/assets/library-footer/facts';
const reads = ['/api/auth/validate', '/api/notifications/summary', '/api/assets', '/api/projects', factsPath];

for (const { width, theme, permissions, key, border } of [
    { width: 1440, theme: 'light', permissions: ['asset:write', 'asset:delete'], key: 'Enter', border: 'rgb(222, 220, 227)' },
    { width: 390, theme: 'dark', permissions: [], key: 'Space', border: 'rgb(39, 39, 42)' }
]) {
    test.describe(width + 'px footer', () => {
        test.use({ appPermissions: ['auth:self', 'asset:read', 'project:read', ...permissions] });
        test('preserves close, dividers, tab order and return focus', async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 850 });
            await page.emulateMedia({ colorScheme: theme });
            await page.route('**/api/**', route => {
                const request = route.request();
                const path = new URL(request.url()).pathname;
                if (request.method() === 'GET' && reads.includes(path)) return route.fallback();
                mockApi.unexpected.push(request.method() + ' ' + path);
                return route.abort('blockedbyclient');
            });
            mockApi.respond('GET', '/api/assets', { json: { assets: [catalog], total: 1 } });
            mockApi.respond('GET', '/api/projects', { json: {
                projects: [{ id: catalog.project_id, name: catalog.project_name }], total: 1
            } });
            mockApi.respond('GET', factsPath, { json: { facts: [] } });
            const main = await visit(page, `asset-library?project_id=${catalog.project_id}`);
            const projectRoute = /#\/asset-library\?project_id=reading-room$/;
            const view = main.getByRole('button', { name: label('common.view', '查看'), exact: true });
            await view.press('Enter');
            const dialog = page.getByRole('dialog', { name: label('assets.detailTitle', '资产详情') });
            await expect(dialog).toBeFocused();
            await expect(page).toHaveURL(/[?&]id=library-footer$/);
            const footer = dialog.locator('.cs-fluid-drawer-footer');
            const buttons = footer.getByRole('button');
            await expect(buttons).toHaveText(permissions.length ? ['编辑', '删除', '关闭'] : ['关闭']);
            const close = buttons.last();
            const closeSize = await close.boundingBox();
            expect([closeSize.width, closeSize.height]).toEqual([52, 32]);
            await expect(close).toHaveCSS('font-size', '14px');
            await expect(close).toHaveCSS('line-height', '20px');
            await expect(close).toHaveCSS('font-weight', '600');
            if (permissions.length) {
                const previous = await buttons.nth(1).boundingBox();
                expect(closeSize.x - previous.x - previous.width).toBe(8);
            }

            const body = dialog.locator('.cs-fluid-drawer-body');
            const lineSelector = ':is(hr, .semi-divider-horizontal, [data-slot="field-separator"])';
            const lines = body.locator(`:scope > ${lineSelector}`);
            await expect(lines).toHaveCount(3);
            await expect(body.getByRole('separator')).toHaveCount(0);
            await expect(body.locator(`:scope > .asset-library-detail-target + ${lineSelector} + *`).getByRole('definition').first()).toBeVisible();
            await expect(lines.nth(1).locator('xpath=following-sibling::*[1]')).toHaveText('项目事实');
            await expect(lines.nth(2).locator('xpath=following-sibling::*[1]').getByRole('button', { name: '查看项目' })).toBeVisible();
            for (const line of await lines.all()) {
                await expect(line).toHaveCSS('margin-top', '12px');
                await expect(line).toHaveCSS('margin-bottom', '12px');
                await expect(line).toHaveCSS('height', '1px');
                await expect(line).toHaveCSS('width', Math.min(620, width) - 48 + 'px');
                const stroke = await line.evaluate(el => {
                    if (!el.firstElementChild) {
                        const style = getComputedStyle(el);
                        return [style.borderBottomWidth, style.borderBottomColor];
                    }
                    const style = getComputedStyle(el.firstElementChild);
                    return [style.height, style.backgroundColor];
                });
                expect(stroke).toEqual(['1px', border]);
            }
            const decoration = await lines.evaluateAll(elements => elements.map(el => el.getAttribute('aria-hidden')));

            const project = body.getByRole('button', { name: '查看项目', exact: true });
            await page.keyboard.press('Shift+Tab');
            await expect(close).toBeFocused();
            for (const previous of [...(await buttons.all()).slice(0, -1).reverse(), project]) {
                await page.keyboard.press('Shift+Tab');
                await expect(previous).toBeFocused();
            }
            for (const next of await buttons.all()) {
                await page.keyboard.press('Tab');
                await expect(next).toBeFocused();
            }
            await page.keyboard.press('Tab');
            await expect(dialog.getByRole('button', { name: '关闭', exact: true }).first()).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await page.keyboard.press('Escape');
            await expect(dialog).toBeVisible();
            await expect(close).toBeFocused();
            await page.keyboard.press(key);
            await expect(dialog).toBeHidden();
            await expect(view).toBeFocused();
            await expect(page).toHaveURL(projectRoute);

            // Reopen and check the same close action with a pointer.
            await view.press('Enter');
            await close.click();
            await expect(dialog).toBeHidden();
            await expect(view).toBeFocused();
            await expect(page).toHaveURL(projectRoute);
            expect(mockApi.calls('GET', factsPath)).toHaveLength(2);
            // Close at the first opportunity after reopening, before a later router render.
            await page.evaluate(() => {
                const observer = new MutationObserver(() => {
                    const button = document.querySelector('.asset-library-detail-close');
                    if (!button) return;
                    observer.disconnect();
                    button.click();
                });
                observer.observe(document.body, { childList: true, subtree: true });
            });
            await view.press('Enter');
            await expect.poll(() => mockApi.calls('GET', factsPath).length).toBe(3);
            await expect(dialog).toBeHidden();
            await expect(view).toBeFocused();
            await expect(page).toHaveURL(projectRoute);
            expect(mockApi.requests.every(r => r.method === 'GET' && reads.includes(r.path))).toBe(true);

            expect(decoration).toEqual(['true', 'true', 'true']);
        });
    });
}
