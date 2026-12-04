import { readFileSync } from 'node:fs';
import { conversationListFixture, expect, STAMP, test, visit } from './fixtures.mjs';

const list = '/api/conversations';
const entry = { id: 'library-drawer-record', title: '馆藏手册讨论', updatedAt: STAMP };
const detail = list + '/' + entry.id;
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', list, detail, detail + '/plan-tasks']);
const layout = el => {
    const r = el.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map(Math.round);
};

for (const [lang, theme] of [['zh-CN', 'light'], ['ar-SA', 'dark']]) {
    test.describe(`phone history in ${lang}`, () => {
        test.use({ appPermissions: ['auth:self', 'chat:read'], viewport: { width: 390, height: 850 },
            colorScheme: theme, hasTouch: true, reducedMotion: lang === 'ar-SA' ? 'no-preference' : 'reduce' });
        test('keeps the history sheet layout, closing behavior and conversation navigation', async ({ page, mockApi }) => {
            const labels = JSON.parse(readFileSync(new URL('../../static/i18n/' + lang + '.json', import.meta.url), 'utf8'));
            if (lang === 'ar-SA') await page.addInitScript(() => {
                const read = Storage.prototype.getItem;
                Storage.prototype.getItem = function (key) {
                    return key === 'csai_lang' ? 'ar-SA' : read.call(this, key);
                };
            });
            await page.route('**/api/**', route => {
                const request = route.request(), path = new URL(request.url()).pathname;
                if (request.method() === 'GET' && allowed.has(path)) return route.fallback();
                mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
                return route.abort('blockedbyclient');
            });
            mockApi.respond('GET', '/api/projects', { json: { projects: [] } });
            mockApi.respond('GET', list, (_, url) => ({ json: conversationListFixture([entry], url) }));
            mockApi.respond('GET', detail + '/plan-tasks', { json: { tasks: [] } });
            mockApi.respond('GET', detail, { json: {
                ...entry, messages: [{ id: 'reading-note', role: 'user', content: '目录附页是一段模拟消息。' }]
            } });
            const main = await visit(page, 'chat');
            const trigger = main.getByRole('button', { name: new RegExp((labels.chat.conversations || '会话') + '$') });
            const panel = page.getByRole('dialog');
            const close = panel.locator('.semi-sidesheet-close, .cs-fluid-drawer-header button');
            const header = panel.locator('.semi-sidesheet-header, .cs-fluid-drawer-header');
            const sidebar = panel.locator('.chat-sidebar-inner');
            const row = sidebar.getByRole('button', { name: new RegExp('^' + entry.title) });
            const isRtl = lang === 'ar-SA';
            await expect(page.locator('html')).toHaveAttribute('dir', isRtl ? 'rtl' : 'ltr');
            await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
            const activeTag = () => page.evaluate(() => document.activeElement.tagName);
            const open = async key => {
                if (key) await trigger.press(key); else await trigger.tap();
                await expect(panel).toBeVisible();
                await expect.poll(() => panel.evaluate(layout)).toEqual([isRtl ? 90 : 0, 0, 300, 850]);
                await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
                await expect(row).toBeVisible();
            };
            await open('Enter');
            const visual = {
                header: await header.evaluate(layout), close: await close.evaluate(layout), body: await sidebar.evaluate(layout),
                surface: await panel.evaluate(el => getComputedStyle(el).backgroundColor)
            };
            console.log('phone history sheet', lang, JSON.stringify({ visual, closeName: await close.getAttribute('aria-label') }));
            const left = isRtl ? 90 : 0;
            expect(visual).toEqual({
                header: [left, 0, 300, 68], close: [isRtl ? 114 : 252, 24, 24, 24],
                body: [left, 68, 300, 782], surface: isRtl ? 'rgb(32, 40, 55)' : 'rgb(249, 250, 254)'
            });
            await expect(close.locator('svg')).toBeVisible();
            await expect(trigger).toBeFocused();
            await page.keyboard.press('Escape');
            await expect(panel).toBeVisible();
            await close.press('Shift+Tab');
            await expect.poll(() => panel.evaluate(el => el.contains(document.activeElement))).toBe(false);
            await close.press('Enter');
            await expect(panel).toBeHidden();
            await expect.poll(activeTag).toBe('BODY');
            await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');

            await open('Space');
            await page.touchscreen.tap(isRtl ? 25 : 365, 420);
            await expect(panel).toBeHidden();
            await expect.poll(activeTag).toBe('BODY');
            await open();
            const panelHasName = await page.getByRole('dialog', {
                name: labels.chat.conversations || '会话列表', exact: true
            }).count();
            const closeHasName = await panel.getByRole('button', { name: labels.common.close, exact: true }).count();
            await row.tap();
            await expect(panel).toBeHidden();
            await expect(page).toHaveURL(url => url.hash === '#/chat?conversation=' + entry.id);
            await expect(main.getByText('目录附页是一段模拟消息。', { exact: true })).toBeVisible();
            expect(mockApi.calls('GET', detail)).toHaveLength(1);
            await open('Enter');
            await expect(row).toHaveAttribute('aria-current', 'true');
            await close.tap();
            await expect(panel).toBeHidden();
            expect(mockApi.writes()).toEqual([]);
            expect([panelHasName, closeHasName]).toEqual([1, 1]);
        });
    });
}
