import { expect, test, visit } from './fixtures.mjs';

const path = '/api/roles';
const reads = new Set(['/api/auth/validate', '/api/notifications/summary', path]);
const original = '馆藏目录读者';
const refreshed = '馆藏目录读者修订版';
const pointerRevision = '馆藏目录读者校订版';
const response = name => ({ roles: [{ name, description: '普通图书借阅目录', tools: [], enabled: true }] });
test.use({ appPermissions: ['auth:self', 'roles:read'] });

for (const [width, theme, motion] of [[1440, 'light', 'no-preference'], [390, 'dark', 'reduce']]) {
    test(`${width}px ${theme} ${motion}: role catalog header refresh retains original input behavior`, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
        await page.route('**/api/**', route => {
            const request = route.request();
            const { pathname } = new URL(request.url());
            if (request.method() === 'GET' && reads.has(pathname)) return route.fallback();
            mockApi.unexpected.push(`${request.method()} ${pathname}`);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', path, { json: response(original) });
        const main = await visit(page, 'roles-management');
        const role = name => main.getByText(name, { exact: true });
        await expect(role(original)).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const header = main.locator('.cs-page-header');
        const button = header.getByRole('button', { name: '刷新', exact: true });
        const search = main.getByPlaceholder('搜索角色名称');
        const busy = () => button.evaluate(el => el.classList.contains('semi-button-loading') || el.getAttribute('aria-busy') === 'true');
        const count = () => mockApi.calls('GET', path).length;
        const initial = count();
        expect(initial).toBeGreaterThan(0);
        await expect.poll(busy).toBe(false);
        await expect(button).toHaveClass(/cs-refresh-button/);
        await expect(header.getByRole('button')).toHaveCount(1);
        await expect(main.getByRole('button', { name: /新建角色|编辑|删除/ })).toHaveCount(0);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await page.mouse.move(0, 0);

        async function checkTabPair() {
            await page.keyboard.press('Tab');
            await expect(search).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(button).toBeFocused();
        }
        const samples = [];
        async function sample(phase) {
            const aria = (await button.ariaSnapshot()).split('\n')[0];
            const details = await button.evaluate(el => {
                const rect = el.getBoundingClientRect();
                const style = getComputedStyle(el);
                const glyph = getComputedStyle(el.querySelector('svg'));
                const surface = el.querySelector(':scope > span[aria-hidden="true"]');
                const animations = [...el.querySelectorAll('*')].map(node => {
                    const css = getComputedStyle(node);
                    return [css.animationName, css.animationDuration, css.animationIterationCount];
                }).filter(([name]) => name !== 'none');
                return {
                    box: [rect.width, rect.height], glyph: [glyph.width, glyph.height],
                    font: [style.fontSize, style.lineHeight, style.fontWeight],
                    padding: [style.paddingInlineStart, style.paddingInlineEnd], radius: style.borderRadius,
                    foreground: style.color, background: surface ? getComputedStyle(surface).backgroundColor : style.backgroundColor,
                    label: el.textContent.trim(), pointerEvents: style.pointerEvents, enabled: !el.disabled,
                    focus: document.activeElement === el, focusVisible: el.matches(':focus-visible'),
                    ariaBusy: el.getAttribute('aria-busy'), animations,
                    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
                };
            });
            samples.push({ phase, aria, ...details });
        }

        await search.focus();
        await page.keyboard.press('Shift+Tab');
        await expect(button).toBeFocused();
        await checkTabPair();
        await sample('idle');
        let release;
        const pending = new Promise(resolve => { release = resolve; });
        mockApi.respond('GET', path, async () => { await pending; return { json: response(refreshed) }; });
        try {
            await page.keyboard.press('Enter');
            await expect.poll(count).toBe(initial + 1);
            await expect.poll(busy).toBe(true);
            await expect(button).toBeFocused();
            await expect(button).toBeEnabled();
            await expect(button).toHaveCSS('pointer-events', 'none');
            await sample('pending');
            await checkTabPair();

            const point = await button.boundingBox();
            await page.mouse.click(point.x + point.width / 2, point.y + point.height / 2);
            await expect(button).not.toBeFocused();
            // Give any input-driven request time to reach the browser mock.
            await page.waitForTimeout(180);
            expect(count()).toBe(initial + 1);
            await page.mouse.move(0, 0);

            await search.focus();
            await page.keyboard.press('Shift+Tab');
            await expect(button).toBeFocused();
            for (const [index, key] of ['Enter', 'Space'].entries()) {
                await page.keyboard.press(key);
                await expect.poll(count).toBe(initial + 2 + index);
                await expect(button).toBeFocused();
            }
            await expect(role(original)).toBeVisible();
        } finally {
            release();
        }
        await expect(role(refreshed)).toBeVisible();
        await expect.poll(busy).toBe(false);
        await expect(button).toBeFocused();
        await sample('settled');
        await checkTabPair();

        mockApi.respond('GET', path, { json: response(pointerRevision) });
        await button.click();
        await expect(role(pointerRevision)).toBeVisible();
        await expect(button).toBeFocused();
        expect(count()).toBe(initial + 4);
        expect(mockApi.calls('GET', path).map(r => r.query)).toEqual(Array(initial + 4).fill(''));
        expect(mockApi.requests.every(r => r.method === 'GET' && reads.has(r.path))).toBe(true);
        expect(mockApi.writes()).toEqual([]);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(page).toHaveURL(/#\/roles-management$/);

        await info.attach('refresh-observations', { body: JSON.stringify({ initial, refreshReads: count() - initial, samples }), contentType: 'application/json' });
        console.log('Role header refresh', JSON.stringify({ width, theme, motion, initial, added: count() - initial, samples }));
        for (const state of samples) expect(state).toMatchObject({
            box: [76, 32], glyph: ['16px', '16px'], font: ['14px', '20px', '600'],
            padding: ['12px', '12px'], radius: '6px', label: '刷新',
            foreground: theme === 'light' ? 'rgb(56, 95, 198)' : 'rgb(155, 184, 255)',
            background: theme === 'light' ? 'rgba(36, 55, 88, 0.035)' : 'rgba(167, 184, 215, 0.043)',
            enabled: true, focus: true, focusVisible: true, reduced: motion === 'reduce'
        });
        expect(samples.map(state => state.pointerEvents)).toEqual(['auto', 'none', 'auto']);
        expect(samples.map(state => state.ariaBusy)).toEqual([null, 'true', null]);
        expect(samples.map(state => state.aria.match(/^[- ]*button "([^"]+)"(?:.*)$/)?.[1]))
            .toEqual(['刷新', '刷新', '刷新']);
        expect(samples.map(state => state.animations)).toEqual([
            [], motion === 'reduce' ? [] : [['cs-refresh-turn', '0.6s', 'infinite']], []
        ]);
    });
}
