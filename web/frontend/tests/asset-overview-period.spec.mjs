import { expect, label, test, visit } from './fixtures.mjs';

const statsPath = '/api/assets/stats';
const recentPath = '/api/assets';
const allowed = new Set([statsPath, recentPath, '/api/auth/validate', '/api/notifications/summary']);
const periods = [7, 30, 90];

test.use({ appPermissions: ['auth:self', 'asset:read'], reducedMotion: 'reduce' });

for (const [width, lang, theme] of [[1440, 'zh-CN', 'light'], [390, 'zh-CN', 'dark'], [390, 'ar-SA', 'light']]) {
    test(`${width}px ${lang} ${theme}: range controls only read the library totals`, async ({ page, mockApi }, info) => {
        const rtl = lang === 'ar-SA';
        if (rtl) await page.addInitScript(() => {
            const get = Storage.prototype.getItem;
            Storage.prototype.getItem = function (key) {
                return key === 'csai_lang' ? 'ar-SA' : get.call(this, key);
            };
        });
        await page.route('**/*', route => {
            const request = route.request();
            const { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
            mockApi.unexpected.push(`Unexpected request in asset overview period test: ${request.method()} ${pathname}`);
            return route.abort();
        });
        mockApi.respond('GET', statsPath, (_entry, url) => ({
            json: { total: 100 + Number(url.searchParams.get('days')), recent: 3, protocols: [], coverage: {}, observation: {} }
        }));
        mockApi.respond('GET', recentPath, { json: { assets: [{ id: 'library-edition-2', host: '河畔馆藏第二版' }], total: 1 } });
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        const main = await visit(page, 'asset-overview');
        await expect(page.locator('html')).toHaveAttribute('dir', rtl ? 'rtl' : 'ltr');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const group = main.getByRole('radiogroup');
        const radio = days => group.getByRole('radio', { name: `${days} 天`, exact: true });
        const refresh = main.locator('.cs-page-header').getByRole('button', { name: rtl ? 'تحديث' : label('common.refresh'), exact: true });
        const total = main.locator('.cs-stat-grid .cs-stat-value').first();
        const reads = () => mockApi.calls('GET', statsPath).map(entry => new URLSearchParams(entry.query).toString());
        const current = async () => periods[(await Promise.all(periods.map(days => radio(days).isChecked()))).indexOf(true)];
        await expect(radio(30)).toBeChecked();
        await expect(total).toHaveText('130');
        await expect(main.getByText('河畔馆藏第二版', { exact: true })).toBeVisible();
        const initialReads = reads();
        expect(initialReads.length).toBeGreaterThan(0);
        expect(initialReads.every(query => query === 'days=30')).toBe(true);
        const initialRecent = mockApi.calls('GET', recentPath).map(entry => entry.query);
        expect(initialRecent.length).toBeGreaterThan(0);
        expect(initialRecent.every(query => JSON.stringify(Object.fromEntries(new URLSearchParams(query))) ===
            JSON.stringify({ page: '1', page_size: '10', sort_by: 'last_seen_at', sort_order: 'desc' }))).toBe(true);

        await page.evaluate(() => document.fonts.ready.then(() => true));
        const textFor = days => group.getByText(`${days} 天`, { exact: true });
        const geometry = async () => {
            const rect = await group.boundingBox();
            const segments = await Promise.all(periods.map(days => textFor(days).evaluate((el, origin) => {
                const box = el.getBoundingClientRect();
                const style = getComputedStyle(el);
                const round = n => Math.round(n * 10) / 10;
                return {
                    box: [round(box.x - origin.x), round(box.y - origin.y), round(box.width), round(box.height)],
                    fill: style.backgroundColor, color: style.color, font: [style.fontSize, style.lineHeight, style.fontWeight],
                    outline: [style.outlineWidth, style.outlineColor, style.outlineOffset], shadow: style.boxShadow
                };
            }, rect)));
            return { size: [rect.width, rect.height], segments };
        };
        const initial = await geometry();
        await info.attach('range-initial', { body: await group.screenshot(), contentType: 'image/png' });
        await refresh.focus();
        await page.keyboard.press('Shift+Tab');
        await expect(radio(30)).toBeFocused();
        const focused = await geometry();
        await info.attach('range-focused', { body: await group.screenshot(), contentType: 'image/png' });
        const trace = [];
        const act = async (name, action) => {
            const start = reads().length;
            await action();
            const days = await current();
            await expect(total).toHaveText(String(100 + days));
            const focus = await group.evaluate(el => {
                const active = document.activeElement;
                if (!el.contains(active)) return 'outside';
                if (active.labels?.length) return active.labels[0].textContent.trim();
                return (active.getAttribute('aria-label') || active.textContent).trim();
            });
            trace.push({ name, days, focus, reads: reads().slice(start) });
        };
        for (const key of ['ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End']) {
            await act(key, () => page.keyboard.press(key));
        }
        await radio(30).focus();
        await act('Enter on 30', () => page.keyboard.press('Enter'));
        await act('Space on 30', () => page.keyboard.press('Space'));
        await act('Tab out', () => page.keyboard.press('Tab'));
        await expect(refresh).toBeFocused();
        await act('Shift+Tab in', () => page.keyboard.press('Shift+Tab'));
        await expect(radio(30)).toBeFocused();
        await act('Pointer on 90', () => textFor(90).click());
        await expect(radio(90)).toBeFocused();
        await act('Pointer on selected 90', () => textFor(90).click());
        await info.attach('range-observations', { body: JSON.stringify({ initial, focused, trace, initialReads, initialRecent }), contentType: 'application/json' });
        const keySelections = rtl ? [7, 90, 7, 30, 7, 7, 7, 7] : [90, 7, 90, 7, 90, 90, 90, 90];
        const selected = [...keySelections, 30, 30, 30, 90, 90];
        const focus = [...keySelections.slice(0, 7), 30, 30, 'outside', 30, 90, 90];
        expect(trace.map(step => step.days)).toEqual(selected);
        expect(trace.map(step => step.focus)).toEqual(focus.map(day => day === 'outside' ? day : `${day} 天`));
        expect(trace.map(step => step.reads)).toEqual(selected.map((day, index) =>
            day === (selected[index - 1] ?? 30) ? [] : [`days=${day}`]));
        expect(initial.size[1]).toBe(32);
        expect(initial.segments.map(({ box }) => [box[1], box[3]])).toEqual([[4, 24], [4, 24], [4, 24]]);
        expect(initial.segments.map(item => item.font)).toEqual(periods.map(() => ['12px', '16px', '600']));
        expect(initial.segments.map(item => item.box[0])).toEqual(
            [...initial.segments.map(item => item.box[0])].sort((a, b) => rtl ? b - a : a - b));
        expect(focused.segments[1].outline.slice(0, 1)).toEqual(['2px']);
        expect(mockApi.calls('GET', recentPath).map(entry => entry.query)).toEqual(initialRecent);
        expect(mockApi.writes()).toEqual([]);
        await expect(page).toHaveURL(/#\/asset-overview$/);
    });
}
