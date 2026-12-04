import { test, expect, visit, paginationLabel } from './fixtures.mjs';

test.use({ appPermissions: ['rbac:read'] });
for (const [width,theme] of [[1440,'light'],[390,'dark']]) {
    test(width + ' ' + theme + ': library lists switch locally with the keyboard', async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/*', r => {
            if (r.request().method() === 'GET') return r.fallback();
            mockApi.unexpected.push(r.request().method());
            return r.abort();
        });
        for (const [key, field, length, record] of [
            ['roles','roles',23,i => ({ name: '阅读组 ' + i })],
            ['users','users',22,i => ({ username: '读者 ' + i })],
            ['resource-assignments','assignments',21,i => ({ resourceLabel: '馆藏 ' + i })]
        ]) mockApi.respond('GET','/api/rbac/' + key,{ json: {
            [field]: Array.from({ length }, (_, n) => ({ id: key + n, ...record(n + 1) }))
        } });
        const main = await visit(page,'platform-rbac');
        const counts = () => ['roles','users','resource-assignments','metadata'].map(
            k => mockApi.calls('GET','/api/rbac/' + k).length
        );
        const names = ['角色权限（23）','平台用户（22）','资源授权（21）'];
        const tabs = names.map(name => main.getByRole('tab',{ name, exact: true }));
        const pageTwo = () => main.getByRole('button',{ name: paginationLabel('page', 2), exact: true }).click();
        const table = main.getByRole('table');
        await expect(tabs[0]).toHaveAttribute('aria-selected','true');
        const panel = main.getByRole('tabpanel', { name: names[0], exact: true });
        await expect(panel).toBeVisible();
        await expect(tabs[0]).toHaveAttribute('aria-controls', await panel.getAttribute('id'));
        await tabs[0].press('Tab');
        await expect(panel).toBeFocused();
        await expect(table.getByText('阅读组 1',{ exact:true })).toBeVisible();
        const initial = counts();
        expect(initial.every(n => n > 0)).toBe(true);
        const rects = await Promise.all(tabs.map(tab => tab.boundingBox()));
        expect(rects.every(r => r.x >= 0 && r.x + r.width <= width)).toBe(true);
        expect(rects.map(r => Math.round(r.y - rects[0].y))).toEqual([0, 0, width === 390 ? 52 : 0]);
        await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
        await pageTwo();
        await expect(table.getByText('阅读组 21',{exact:true})).toBeVisible();
        await tabs[0].press('ArrowRight');
        await expect(tabs[1]).toBeFocused();
        await expect(tabs[0]).toHaveAttribute('aria-selected','true');
        await tabs[1].press('Enter');
        await expect(tabs[1]).toBeFocused();
        await expect(table.getByText('读者 1',{exact:true})).toBeVisible();
        await pageTwo();
        await expect(table.getByText('读者 21',{exact:true})).toBeVisible();
        await tabs[1].press('End');
        await expect(tabs[2]).toBeFocused();
        await tabs[2].press('Space');
        await expect(table.getByText('馆藏 1',{exact:true})).toBeVisible();
        await pageTwo();
        await expect(table.getByText('馆藏 21',{exact:true})).toBeVisible();
        await tabs[2].press('ArrowRight');
        await expect(tabs[0]).toBeFocused();
        await tabs[0].press('ArrowLeft');
        await expect(tabs[2]).toBeFocused();
        await tabs[2].press('Home');
        await expect(tabs[0]).toBeFocused();
        for (const [i, name] of ['阅读组','读者','馆藏'].entries()) {
            await tabs[i].click();
            await expect(main.getByRole('button', { name: paginationLabel('page', 2), exact: true })).toHaveAttribute('aria-current', 'page');
            await expect(table.getByText(name + ' 21',{ exact:true })).toBeVisible();
        }
        expect(counts()).toEqual(initial);
        expect(mockApi.writes()).toEqual([]);
    });
}
