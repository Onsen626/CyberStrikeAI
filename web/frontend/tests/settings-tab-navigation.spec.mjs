import { readFileSync } from 'node:fs';
import { test, expect, label, visit } from './fixtures.mjs';

const sections = ['basic', 'models', 'token-usage', 'storage', 'update', 'audit', 'appearance'];
const textKeys = ['basic', 'models', 'tokenUsage', 'storage', 'update', 'audit', 'appearance'];
const usage = '/api/usage/tokens';
const audit = ['/api/audit/meta', '/api/audit/summary', '/api/audit/logs'];
const auditTitle = '图书目录核对记录';

test.use({ appPermissions: ['dashboard:read', 'audit:read', 'auth:self'] });

async function setup(page, mockApi, lang) {
    await page.route('**/*', route => {
        if (route.request().method() === 'GET') return route.fallback();
        mockApi.unexpected.push('Blocked ' + route.request().method());
        return route.abort();
    });
    mockApi.respond('GET', usage, { json: { summary: { totalTokens: 42 }, recent: [
        { id: 'book-1', model: '图书书目', source: '社区图书馆' }
    ] } });
    mockApi.respond('GET', audit[0], { json: { enabled: true } });
    mockApi.respond('GET', audit[1], { json: { total: 1 } });
    mockApi.respond('GET', audit[2], { json: { total: 1, logs: [{ id: 'book-audit', message: auditTitle, actor: '图书管理员' }] } });
    const json = JSON.parse(readFileSync(new URL('../../static/i18n/' + lang + '.json', import.meta.url)));
    const names = Object.fromEntries(sections.map((section, i) => [section, json.settings.nav[textKeys[i]] ?? { models: '模型与工具', appearance: '外观' }[section]]));
    const allowed = new Set([usage, ...audit, '/api/auth/validate', '/api/notifications/summary']);
    const assertReads = () => {
        expect(mockApi.requests.filter(r => r.method !== 'GET' || !allowed.has(r.path))).toEqual([]);
        expect(mockApi.writes()).toEqual([]);
    };
    return { names, assertReads };
}

for (const lang of ['zh-CN', 'ar-SA']) {
    test(lang + ': settings navigation keeps desktop neighbors, lazy reads and browser history', async ({ page, mockApi }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        const { names, assertReads } = await setup(page, mockApi, lang);
        const main = await visit(page, 'settings?section=appearance&fixture=books');
        if (lang === 'ar-SA') {
            await main.getByRole('combobox').filter({ hasText: '简体中文' }).press('Enter');
            await page.getByRole('option', { name: 'العربية', exact: true }).press('Enter');
        }
        const list = main.getByRole('tablist');
        const tab = key => list.getByRole('tab', { name: names[key], exact: true });
        const panel = key => main.getByRole('tabpanel', { name: names[key], exact: true });
        const reads = path => mockApi.calls('GET', path).length;
        expect(reads(usage) + audit.reduce((n, path) => n + reads(path), 0)).toBe(0);
        await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar-SA' ? 'rtl' : 'ltr');
        await expect(list.getByRole('tab')).toHaveCount(sections.length);
        for (const [i, key] of sections.entries()) await expect(list.getByRole('tab').nth(i)).toHaveAccessibleName(names[key]);
        await expect(tab('appearance')).toHaveAttribute('aria-selected', 'true');
        await expect(panel('appearance')).toBeVisible();
        const [first, last] = await Promise.all([tab('basic').boundingBox(), tab('appearance').boundingBox()]);
        expect(last.y).toBeGreaterThan(first.y);
        expect(Math.abs(last.x - first.x)).toBeLessThan(2);
        await tab('appearance').press('ArrowUp');
        await expect(tab('audit')).toBeFocused();
        await expect(tab('appearance')).toHaveAttribute('aria-selected', 'true');
        expect(reads(audit[2])).toBe(0);
        await tab('audit').press('Enter');
        await expect(tab('audit')).toBeFocused();
        await expect(panel('audit').getByText(auditTitle)).toBeVisible();
        await expect(page).toHaveURL(/section=audit&fixture=books$/);
        const firstAudit = audit.map(reads);
        expect(firstAudit.every(n => n > 0)).toBe(true);
        expect(reads(usage)).toBe(0);

        // A separate history entry is followed by a click that replaces that entry.
        await page.evaluate(() => { location.hash = '/settings?section=appearance&fixture=books&history=next'; });
        await expect(panel('appearance')).toBeVisible();
        await tab('token-usage').click();
        await expect(panel('token-usage').getByText('图书书目', { exact: true })).toBeVisible();
        await expect(page).toHaveURL(/section=token-usage&fixture=books&history=next$/);
        const firstUsage = reads(usage);
        await page.goBack();
        await expect(panel('audit')).toBeVisible();
        await expect(page).toHaveURL(/section=audit&fixture=books$/);
        await page.goForward();
        await expect(panel('token-usage')).toBeVisible();
        await expect(page).toHaveURL(/section=token-usage&fixture=books&history=next$/);
        expect(audit.map(reads)).toEqual(firstAudit);
        expect(reads(usage)).toBe(firstUsage);
        assertReads();
    });
}

test('narrow settings expose overflow choices without opening neighboring sections', async ({ page, mockApi }) => {
    await page.setViewportSize({ width: 390, height: 850 });
    const { names, assertReads } = await setup(page, mockApi, 'zh-CN');
    const main = await visit(page, 'settings?section=token-usage');
    const list = main.getByRole('tablist');
    const tab = key => list.getByRole('tab', { name: names[key], exact: true });
    const end = list.getByRole('button').and(list.locator('[data-overflow-edge="end"]'));
    await expect(tab('token-usage')).toHaveAttribute('aria-selected', 'true');
    await expect(end).toBeEnabled();
    await end.hover();
    await expect(page.getByRole('menu')).toBeVisible();
    const item = page.getByRole('menuitem').filter({ hasText: names.audit });
    await expect(item).toBeVisible();
    await item.click();
    await expect(main.getByRole('tabpanel', { name: names.audit, exact: true }).getByText(auditTitle)).toBeVisible();
    await tab('audit').press('ArrowRight');
    await expect(tab('appearance')).toBeFocused();
    await expect(tab('audit')).toHaveAttribute('aria-selected', 'true');
    await tab('appearance').press('Space');
    await expect(main.getByRole('tabpanel', { name: names.appearance, exact: true })).toBeVisible();
    await expect(tab('appearance')).toBeFocused();
    assertReads();
});

test('narrow RTL keeps the adjacent audit tab reachable from appearance', async ({ page, mockApi }) => {
    await page.setViewportSize({ width: 390, height: 850 });
    const { names, assertReads } = await setup(page, mockApi, 'ar-SA');
    const main = await visit(page, 'settings?section=appearance');
    await main.getByRole('combobox').filter({ hasText: '简体中文' }).press('Enter');
    await page.getByRole('option', { name: 'العربية', exact: true }).press('Enter');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const list = main.getByRole('tablist');
    const appearance = list.getByRole('tab', { name: names.appearance, exact: true });
    const adjacent = list.getByRole('tab', { name: names.audit, exact: true });
    await expect(appearance).toHaveAttribute('aria-selected', 'true');
    await appearance.press('ArrowLeft');
    await expect(adjacent).toBeFocused();
    await expect(appearance).toHaveAttribute('aria-selected', 'true');
    expect(mockApi.calls('GET', audit[2])).toHaveLength(0);
    await adjacent.press('Enter');
    await expect(main.getByRole('tabpanel', { name: names.audit, exact: true }).getByText(auditTitle)).toBeVisible();
    await expect(adjacent).toBeFocused();
    assertReads();
});

test.describe('without section read permissions', () => {
    test.use({ appPermissions: ['auth:self'] });
    test('shows the selected permission notices without reading usage or audit data', async ({ page, mockApi }) => {
        const { names, assertReads } = await setup(page, mockApi, 'zh-CN');
        const main = await visit(page, 'settings?section=appearance');
        for (const [section, permission] of [['token-usage', 'dashboard:read'], ['audit', 'audit:read']]) {
            await main.getByRole('tab', { name: names[section], exact: true }).click();
            await expect(main.getByRole('tabpanel', { name: names[section], exact: true }).getByText(
                new RegExp(permission)
            )).toBeVisible();
        }
        for (const path of [usage, ...audit]) expect(mockApi.calls('GET', path)).toHaveLength(0);
        assertReads();
    });
});

test.describe('call interception in settings', () => {
    test.use({ appPermissions: ['auth:self', 'config:read', 'hitl:read'] });
    const guard = label('nav.toolGuard', '调用拦截');

    for (const width of [1440, 390]) {
        test(`settings tab at ${width}px keeps the existing read-only policy and route`, async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 850 });
            const main = await visit(page, 'settings?section=appearance');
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
            const hitl = nav.getByRole('region', { name: '工作台', exact: true })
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
