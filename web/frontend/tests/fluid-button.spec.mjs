import { test, expect, visit } from './fixtures.mjs';

const directory = '/api/skills';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', directory]);
const initialTitle = '河岸图书馆地方志目录';
const revisedTitle = '河岸图书馆地方志目录修订版';
const filteredTitle = '地方志摘录馆藏';
const catalog = name => ({ skills: [{ id: 'library-catalog', name, description: '虚构馆藏资料' }], total: 1 });

test.use({ appPermissions: ['auth:self', 'skills:read'] });

test.beforeEach(async ({ page, mockApi }) => {
    await page.route('**/*', route => {
        const request = route.request(), { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!/^\/api(?:\/|$)/.test(pathname) || allowed.has(pathname))) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', directory, { json: catalog(initialTitle) });
});

function sample(button) {
    return button.evaluate(async el => {
        const transitions = el.getAnimations({ subtree: true }).filter(animation => animation instanceof CSSTransition);
        await Promise.allSettled(transitions.map(transition => transition.finished));
        const style = getComputedStyle(el);
        const surface = el.querySelector(':scope > span[aria-hidden="true"]');
        const glyph = getComputedStyle(el.querySelector('svg'));
        const box = el.getBoundingClientRect();
        return {
            size: [Math.round(box.width), box.height], label: el.textContent.trim(), glyph: [glyph.width, glyph.height],
            type: [style.fontSize, style.lineHeight, style.fontWeight], color: style.color, radius: style.borderRadius,
            surface: getComputedStyle(surface || el).backgroundColor,
            pointer: style.pointerEvents, disabled: el.disabled, busy: el.getAttribute('aria-busy'),
            focused: el === document.activeElement, outline: [style.outlineStyle, style.outlineWidth, style.outlineOffset],
            spins: [...el.querySelectorAll('*')].some(child => getComputedStyle(child).animationIterationCount === 'infinite'),
            inViewport: box.left >= 0 && box.right <= innerWidth
        };
    });
}

for (const [width, theme, motion] of [[1440, 'light', 'no-preference'], [390, 'dark', 'reduce']]) {
    test(`skills ${width}px ${theme}: waiting blocks repeat clicks and keeps keyboard refresh available`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
        const main = await visit(page, 'skills-management');
        const header = main.locator('.cs-page-header');
        const button = header.getByRole('button', { name: /刷新$/ });
        const search = main.getByPlaceholder('搜索技能名称或描述');
        const calls = () => mockApi.calls('GET', directory);
        await expect(main.getByText(initialTitle, { exact: true })).toBeVisible();
        await expect(header.getByRole('button')).toHaveCount(1);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await page.mouse.move(0, 0);
        const rest = await sample(button);
        const restName = (await button.ariaSnapshot()).split('\n')[0];
        const initial = calls().length;
        expect(initial).toBeGreaterThan(0);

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
        const focused = await sample(button);
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        mockApi.respond('GET', directory, async () => { await gate; return { json: catalog(revisedTitle) }; });
        let pending, pendingName, afterPointer, reentered;
        try {
            await page.keyboard.press('Enter');
            await expect.poll(() => calls().length).toBe(initial + 1);
            await expect(button).toHaveCSS('pointer-events', 'none');
            await expect(button).toBeEnabled();
            await expect(button).toBeFocused();
            pending = await sample(button);
            pendingName = (await button.ariaSnapshot()).split('\n')[0];
            await verifyFocusOrder();

            const box = await button.boundingBox();
            for (let i = 0; i < 2; i++) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
            afterPointer = await sample(button);
            expect(afterPointer.focused).toBe(false);
            await page.mouse.move(0, 0);
            await search.focus();
            await page.keyboard.press('Shift+Tab');
            reentered = (await sample(button)).focused;
            await expect(button).toBeFocused();
            expect(calls()).toHaveLength(initial + 1);
            for (const [i, key] of ['Enter', 'Space'].entries()) {
                await page.keyboard.press(key);
                await expect.poll(() => calls().length).toBe(initial + i + 2);
                await expect(button).toBeFocused();
            }
            await expect(main.getByText(initialTitle, { exact: true })).toBeVisible();
            expect(calls().slice(initial).every(call => !call.fulfilled)).toBe(true);
        } finally {
            release();
        }
        await expect(main.getByText(revisedTitle, { exact: true })).toBeVisible();
        await expect(button).toBeEnabled();
        await verifyFocusOrder();
        const settled = await sample(button);
        const beforeSearch = calls().length;
        mockApi.respond('GET', directory, { json: catalog(filteredTitle) });
        await search.fill('地方志');
        await expect(main.getByText(filteredTitle, { exact: true })).toBeVisible();
        await expect.poll(() => calls().length).toBe(beforeSearch + 1);
        await button.click();
        await expect.poll(() => calls().length).toBe(beforeSearch + 2);
        await expect(button).toBeFocused();
        expect(calls().slice(0, beforeSearch).map(call => call.query)).toEqual(Array(beforeSearch).fill('?limit=20&offset=0'));
        expect(calls().slice(beforeSearch).map(call => Object.fromEntries(new URLSearchParams(call.query)))).toEqual(
            Array(2).fill({ search: '地方志', limit: '20', offset: '0' })
        );
        expect(mockApi.requests.every(call => call.method === 'GET' && allowed.has(call.path))).toBe(true);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(page).toHaveURL(/#\/skills-management$/);
        console.log('Skills catalog header', JSON.stringify({
            width, theme, motion, rest, focused, pending, settled, restName, pendingName,
            afterPointer: afterPointer.focused, reentered, pendingReads: beforeSearch - initial
        }));
        expect([restName, pendingName]).toEqual(['- button "刷新"', '- button "刷新"']);
        expect(rest).toMatchObject({
            size: [76, 36], label: '刷新', glyph: ['16px', '16px'], type: ['13px', '20px', '400'], radius: '8px',
            color: theme === 'light' ? 'rgb(24, 23, 27)' : 'rgb(255, 255, 255)',
            surface: theme === 'light' ? 'color(srgb 0.0941176 0.0901961 0.105882 / 0.09)' : 'color(srgb 1 1 1 / 0.09)',
            pointer: 'auto', disabled: false, busy: null, focused: false, spins: false, inViewport: true
        });
        expect(focused).toEqual({ ...rest, focused: true, outline: ['solid', '2px', '2px'] });
        expect(pending).toEqual({ ...focused, pointer: 'none', busy: 'true', spins: motion === 'no-preference' });
        expect(settled).toEqual(focused);
    });
}

test('skills: button uses system theme, visible keyboard focus and reduced transitions', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const main = await visit(page, 'skills-management');
    const refresh = main.locator('.cs-page-header').getByRole('button', { name: '刷新', exact: true });
    await page.mouse.move(0, 0);
    await expect(page.locator('html')).toHaveAttribute('data-theme-preference', 'system');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(refresh).toHaveCSS('color', 'rgb(255, 255, 255)');
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(refresh).toHaveCSS('color', 'rgb(24, 23, 27)');
    await page.keyboard.press('Tab');
    await refresh.focus();
    await expect(refresh).toBeFocused();
    await expect(refresh).toHaveCSS('outline-style', 'solid');
    await expect(refresh).toHaveCSS('transition-duration', '0s');
});
