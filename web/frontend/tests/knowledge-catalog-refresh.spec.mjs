import { expect, test, visit } from './fixtures.mjs';

const items = '/api/knowledge/items';
const stats = '/api/knowledge/stats';
const status = '/api/knowledge/index-status';
const categories = '/api/knowledge/categories';
const refreshed = [items, stats, status];
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', ...refreshed, categories]);
const firstTitle = '河岸图书馆馆藏目录';
const revisedTitle = '河岸图书馆馆藏目录修订版';
const finalTitle = '河岸图书馆馆藏目录校订版';
const catalog = title => ({ items: [{ id: 'reading-room-catalog', title, category: '地方志' }], total: 1 });

test.use({ appPermissions: ['auth:self', 'knowledge:read'] });

async function measure(button) {
    return button.evaluate(async el => {
        // Read the stable focus and surface colors after their CSS transitions.
        const transitions = el.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSTransition);
        await Promise.allSettled(transitions.map(transition => transition.finished));
        const style = getComputedStyle(el);
        const glyph = el.querySelector('svg');
        const icon = getComputedStyle(glyph);
        const surface = el.querySelector(':scope > span[aria-hidden="true"]');
        const box = el.getBoundingClientRect();
        return {
            size: [Math.round(box.width * 100) / 100, box.height], glyph: [icon.width, icon.height],
            type: [style.fontSize, style.lineHeight, style.fontWeight], radius: style.borderRadius,
            color: style.color, surface: getComputedStyle(surface || el).backgroundColor,
            focusVisible: el.matches(':focus-visible'), pointer: style.pointerEvents,
            glyphSpins: icon.animationName !== 'none', refreshGlyph: glyph.classList.contains('tabler-icon-refresh'),
            outline: [style.outlineStyle, style.outlineWidth, style.outlineColor, style.outlineOffset],
            busy: el.getAttribute('aria-busy'), inViewport: box.left >= 0 && box.right <= innerWidth
        };
    });
}

for (const [width, theme, motion] of [[1440, 'light', 'no-preference'], [390, 'dark', 'reduce']]) {
    test(`${width}px ${theme}: header refresh accepts repeated mouse and keyboard activation during reads`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!/^\/api(?:\/|$)/.test(pathname) || allowed.has(pathname))) return route.fallback();
            mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
            return route.abort('blockedbyclient');
        });
        const firstStats = { total_items: 1, total_categories: 1 };
        const firstStatus = { indexed_items: 1, pending_items: 0 };
        mockApi.respond('GET', items, { json: catalog(firstTitle) });
        mockApi.respond('GET', stats, { json: firstStats });
        mockApi.respond('GET', status, { json: firstStatus });
        mockApi.respond('GET', categories, { json: { categories: ['地方志'] } });
        const main = await visit(page, 'knowledge-management');
        await expect(main.getByText(firstTitle, { exact: true })).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const count = path => mockApi.calls('GET', path).length;
        const paths = [...refreshed, categories];
        await expect.poll(() => paths.every(path => count(path) > 0 && mockApi.calls('GET', path).every(call => call.fulfilled))).toBe(true);
        const before = paths.map(count);
        const added = () => paths.map((path, index) => count(path) - before[index]);
        const header = main.locator('.cs-page-header');
        const button = header.getByRole('button', { name: '刷新', exact: true });
        const search = main.getByRole('textbox', { name: '搜索标题或内容' });
        await expect(header.getByRole('button')).toHaveCount(1);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await page.mouse.move(0, 0);
        const rest = await measure(button);

        async function verifyFocusOrder() {
            await expect(button).toBeFocused();
            await page.keyboard.press('Tab');
            await expect(search).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(button).toBeFocused();
        }

        await search.focus();
        await page.keyboard.press('Shift+Tab');
        await verifyFocusOrder();
        await expect(button).toHaveCSS('outline-width', '2px');
        const focused = await measure(button);
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        for (const [path, payload] of [[items, catalog(revisedTitle)], [stats, firstStats], [status, firstStatus]]) {
            mockApi.respond('GET', path, async () => { await gate; return { json: payload }; });
        }
        let pending;
        try {
            await button.click();
            await expect.poll(added).toEqual([1, 1, 1, 0]);
            await expect(button).toBeFocused();
            await expect(button).toBeEnabled();
            await expect(button).toHaveCSS('pointer-events', 'auto', { timeout: 1500 });
            await page.mouse.move(0, 0);
            await verifyFocusOrder();
            pending = await measure(button);
            await button.click();
            await expect.poll(added).toEqual([2, 2, 2, 0]);
            await expect(button).toBeFocused();
            for (const [i, key] of ['Enter', 'Space'].entries()) {
                await page.keyboard.press(key);
                await expect.poll(added).toEqual(Array(3).fill(i + 3).concat(0));
                await expect(button).toBeFocused();
            }
            for (const [i, path] of refreshed.entries()) {
                expect(mockApi.calls('GET', path).slice(before[i]).every(call => !call.fulfilled)).toBe(true);
            }
            await expect(main.getByText(firstTitle, { exact: true })).toBeVisible();
        } finally {
            release();
        }
        await expect(main.getByText(revisedTitle, { exact: true })).toBeVisible();
        await expect.poll(() => refreshed.every(path => mockApi.calls('GET', path).every(call => call.fulfilled))).toBe(true);
        await expect(button).toBeFocused();
        await page.mouse.move(0, 0);
        await verifyFocusOrder();
        const settled = await measure(button);
        mockApi.respond('GET', items, { json: catalog(finalTitle) });
        await button.click();
        await expect(main.getByText(finalTitle, { exact: true })).toBeVisible();
        await expect.poll(added).toEqual([5, 5, 5, 0]);
        await expect(button).toBeFocused();
        for (const path of paths) {
            expect(mockApi.calls('GET', path).map(call => call.query)).toEqual(Array(count(path)).fill(path === items ? '?limit=20&offset=0' : ''));
        }
        expect(mockApi.requests.every(call => call.method === 'GET' && allowed.has(call.path))).toBe(true);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(page).toHaveURL(/#\/knowledge-management$/);
        console.log('Knowledge catalog refresh', JSON.stringify({ width, theme, motion, before, added: added(), rest, focused, pending, settled }));
        expect(rest).toMatchObject({
            size: [76, 36], glyph: ['16px', '16px'], type: ['13px', '20px', '400'], radius: '8px',
            color: theme === 'light' ? 'rgb(24, 23, 27)' : 'rgb(255, 255, 255)',
            surface: theme === 'light' ? 'color(srgb 0.0941176 0.0901961 0.105882 / 0.09)' : 'color(srgb 1 1 1 / 0.09)',
            pointer: 'auto', busy: null, refreshGlyph: true, glyphSpins: false, focusVisible: false, inViewport: true
        });
        expect(focused).toEqual({
            ...rest, focusVisible: true,
            outline: ['solid', '2px', theme === 'dark' ? 'rgb(167, 101, 247)' : 'rgb(102, 1, 229)', '2px']
        });
        expect(pending).toEqual(focused);
        expect(settled).toEqual(focused);
    });
}
