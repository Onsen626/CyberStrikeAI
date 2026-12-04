import { test, expect, label, visit } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'config:read', 'config:write'] });

for (const width of [1440, 390]) for (const language of ['zh-CN', 'ar-SA']) {
    test(width + 'px ' + language + ': manual keyboard selection preserves drafts, lazy reads and history', async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        const main = await visit(page, 'settings?section=basic&fixture=books');
        if (language === 'ar-SA') {
            await page.getByRole('button', { name: 'zh-CN', exact: true }).click();
            await page.getByRole('menuitemradio', { name: 'العربية', exact: true }).click();
        }
        await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar-SA' ? 'rtl' : 'ltr');
        const tabs = main.getByRole('tablist').getByRole('tab');
        const [basic, models, guard] = [tabs.nth(0), tabs.nth(1), tabs.nth(2)];
        const reads = path => mockApi.calls('GET', path).length;
        await expect(basic).toHaveAttribute('aria-selected', 'true');
        const text = main.getByRole('textbox').first();
        await text.fill('# unsaved example');
        await basic.press(width === 390 ? 'ArrowRight' : 'ArrowDown');
        await expect(models).toBeFocused();
        await expect(basic).toHaveAttribute('aria-selected', 'true');
        expect(reads('/api/config/tools')).toBe(0);
        await models.press('Enter');
        await expect(models).toHaveAttribute('aria-selected', 'true');
        await expect(page).toHaveURL(/section=models&fixture=books$/);
        await expect.poll(() => reads('/api/config/tools')).toBeGreaterThan(0);
        expect(reads('/api/tool-guard')).toBe(0);
        await page.evaluate(() => { location.hash = '/settings?section=tool-guard&fixture=next'; });
        await expect(guard).toHaveAttribute('aria-selected', 'true');
        const count = reads('/api/config/tools');
        await basic.press('Space');
        await expect(text).toHaveValue('# unsaved example');
        await expect(page).toHaveURL(/section=basic&fixture=next$/);
        await page.goBack();
        await expect(models).toHaveAttribute('aria-selected', 'true');
        await page.goForward();
        await expect(basic).toHaveAttribute('aria-selected', 'true');
        expect(reads('/api/config/tools')).toBe(count);
        expect(mockApi.writes()).toEqual([]);
    });
}

for (const [key, index] of [['basic', 0], ['models', 1], ['tool-guard', 2]]) {
    test(key + ': deep link survives refresh', async ({ page, mockApi }) => {
        const main = await visit(page, 'settings?section=' + key);
        const tab = main.getByRole('tablist').getByRole('tab').nth(index);
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        await page.reload();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        await expect(main.getByRole('tabpanel')).toBeVisible();
        expect(mockApi.writes()).toEqual([]);
    });
}

test.describe('call interception in settings', () => {
    test.use({ appPermissions: ['auth:self', 'config:read', 'hitl:read'] });
    const guard = label('nav.toolGuard', '调用拦截');

    for (const width of [1440, 390]) {
        test(`settings tab at ${width}px keeps the existing read-only policy and route`, async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 850 });
            const main = await visit(page, 'settings?section=basic');
            expect(mockApi.calls('GET', '/api/tool-guard')).toHaveLength(0);
            const tab = main.getByRole('tab', { name: guard, exact: true });
            await tab.click({ timeout: 1500 });
            await expect(page).toHaveURL(/#\/settings\?section=tool-guard$/);
            await expect(tab).toHaveAttribute('aria-selected', 'true');
            const panel = main.getByRole('tabpanel', { name: guard, exact: true });
            await expect(panel.getByRole('heading', { name: guard, level: 2, exact: true })).toBeVisible();
            await expect(panel.getByRole('switch', { name: label('toolGuard.enabled'), exact: true })).toBeDisabled();
            expect(mockApi.calls('GET', '/api/tool-guard').filter(call => call.fulfilled).length).toBeGreaterThan(0);
            await expect(panel.getByRole('button').filter({ hasText: label('toolGuard.save') })).toBeDisabled();
            expect(await main.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

            if (width === 390) await page.getByRole('button', { name: label('common.expandPanel'), exact: true }).click();
            const nav = page.locator('.dn-navigation');
            for (const name of [label('nav.security'), guard]) {
                await expect(nav.getByRole('button', { name, exact: true })).toHaveCount(0);
            }
            const hitl = nav
                .getByRole('button', { name: label('nav.hitl'), exact: true });
            expect(await hitl.getAttribute('aria-expanded')).toBeNull();
            await hitl.click();
            await expect(page).toHaveURL(/#\/hitl$/);
            await visit(page, 'tool-guard');
            await expect(page).toHaveURL(/#\/settings\?section=tool-guard$/);
            await expect(tab).toHaveAttribute('aria-selected', 'true');
            expect(mockApi.writes()).toEqual([]);
        });
    }
});
