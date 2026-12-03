import { readFileSync } from 'node:fs';
import { expect, test, visit } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'knowledge:read'] });
const permittedReads = new Set([
    '/api/auth/validate', '/api/notifications/summary',
    '/api/knowledge/items', '/api/knowledge/stats', '/api/knowledge/categories',
    '/api/knowledge/index-status', '/api/knowledge/retrieval-logs'
]);
const layout = el => {
    const r = el.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map(Math.round);
};

for (const [lang, theme] of [['zh-CN', 'light'], ['ar-SA', 'dark']]) {
    test(lang + ' ' + theme + ': phone catalog sheet keeps its hierarchy, controls and selection', async ({ page, mockApi }) => {
        const messages = JSON.parse(readFileSync(new URL('../../static/i18n/' + lang + '.json', import.meta.url)));
        if (lang === 'ar-SA') await page.addInitScript(() => {
            const read = Storage.prototype.getItem;
            Storage.prototype.getItem = function (key) {
                return key === 'csai_lang' ? 'ar-SA' : read.call(this, key);
            };
        });
        await page.setViewportSize({ width: 390, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/*', route => {
            const req = route.request(), path = new URL(req.url()).pathname;
            if (req.method() === 'GET' && (!path.startsWith('/api/') || permittedReads.has(path))) return route.fallback();
            mockApi.unexpected.push('Blocked ' + req.method() + ' ' + path);
            return route.abort();
        });
        mockApi.respond('GET', '/api/knowledge/items', { json: { total: 1, items: [{ id: 'book-1', title: '河岸书目' }] } });
        mockApi.respond('GET', '/api/knowledge/retrieval-logs', { json: { logs: [{ id: 'query-1', query: '地方志目录' }] } });
        const main = await visit(page, 'knowledge-management');
        await expect(main.getByRole('cell', { name: '河岸书目' })).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar-SA' ? 'rtl' : 'ltr');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const trigger = page.getByRole('button', { name: messages.common.expandPanel, exact: true });
        const drawer = page.getByRole('dialog', { name: messages.nav.navigation || '导航', exact: true });
        const heading = drawer.getByRole('heading', { name: new RegExp(messages.nav.navigation || '导航') });
        const header = drawer.locator('.semi-sidesheet-header, .cs-fluid-drawer-header');
        const close = drawer.locator('.semi-sidesheet-close, .cs-fluid-drawer-header button');
        const brand = drawer.getByRole('button', { name: 'CyberStrikeAI', exact: true });
        const group = drawer.getByRole('menuitem', { name: messages.nav.knowledge, exact: true });
        const item = key => drawer.getByRole('menuitem', { name: messages.nav[key], exact: true });
        const rtl = lang === 'ar-SA';
        const left = rtl ? 126 : 0;
        const activeTag = () => page.evaluate(() => document.activeElement.tagName);
        const open = async key => {
            await trigger.press(key);
            await expect(drawer).toBeVisible();
            await expect.poll(() => drawer.evaluate(layout)).toEqual([left, 0, 264, 850]);
            await expect(trigger).toBeFocused();
            await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
        };
        await open('Enter');
        await expect(heading).toBeVisible();
        expect(await header.evaluate(layout)).toEqual([left, 0, 264, 68]);
        expect(await close.evaluate(layout)).toEqual([left + (rtl ? 24 : 216), 24, 24, 24]);
        expect(await brand.evaluate(layout)).toEqual([left, 68, 264, 76]);
        await expect(group).toHaveAttribute('aria-expanded', 'true');
        await expect(item('knowledgeManagement')).toHaveClass(/semi-navigation-item-selected/);
        await expect(drawer.getByRole('menuitem', { name: messages.nav.assets, exact: true })).toHaveCount(0);
        await close.press('Shift+Tab');
        await expect.poll(() => drawer.evaluate(el => el.contains(document.activeElement))).toBe(false);
        await expect(drawer).toBeVisible();
        await close.press('Tab');
        await expect(brand).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(drawer).toBeVisible();
        await group.press('Enter');
        await expect(group).toHaveAttribute('aria-expanded', 'false');
        await group.press('Enter');
        await expect(group).toHaveAttribute('aria-expanded', 'true');
        await close.press('Enter');
        await expect(drawer).toBeHidden();
        await expect.poll(activeTag).toBe('BODY');

        await open('Space');
        await page.mouse.click(rtl ? 20 : 370, 430);
        await expect(drawer).toBeHidden();
        await expect.poll(activeTag).toBe('BODY');

        await open('Enter');
        expect(mockApi.calls('GET', '/api/knowledge/retrieval-logs')).toHaveLength(0);
        await item('knowledgeRetrievalLogs').press('Enter');
        await expect(page).toHaveURL(/#\/knowledge-retrieval-logs$/);
        await expect(drawer).toBeHidden();
        await expect(main.getByText('地方志目录', { exact: true })).toBeVisible();
        await expect.poll(activeTag).toBe('BODY');
        await open('Enter');
        await expect(group).toHaveAttribute('aria-expanded', 'true');
        await expect(item('knowledgeRetrievalLogs')).toHaveClass(/semi-navigation-item-selected/);
        await close.press('Enter');
        await expect(drawer).toBeHidden();
        expect(mockApi.writes()).toEqual([]);
    });
}
