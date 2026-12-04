import { expect, test, visit } from './fixtures.mjs';

const endpoint = '/api/multi-agent/markdown-agents';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', endpoint]);
const original = '地方志馆藏目录';
const revision = '地方志馆藏目录修订版';
const final = '地方志馆藏目录校订版';
const response = name => ({ agents: [
    { id: 'library-index', name, filename: 'gazetteers.md', description: '虚构馆藏书目' }
] });
test.use({ appPermissions: ['auth:self', 'agents:read'] });

async function observation(button) {
    const accessible = (await button.ariaSnapshot()).split('\n')[0];
    return { accessible, ...await button.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const css = getComputedStyle(el), icon = getComputedStyle(el.querySelector('svg'));
        const surface = el.querySelector(':scope > span[aria-hidden="true"]');
        return {
            size: [rect.width, rect.height], icon: [icon.width, icon.height],
            typography: [css.fontSize, css.lineHeight, css.fontWeight], radius: css.borderRadius,
            foreground: css.color, background: surface ? getComputedStyle(surface).backgroundColor : css.backgroundColor,
            label: el.textContent.trim(), ariaBusy: el.getAttribute('aria-busy'), focused: el === document.activeElement,
            focusVisible: el.matches(':focus-visible'), pointer: css.pointerEvents,
            animations: Array.from(el.querySelectorAll('*'), node => {
                const style = getComputedStyle(node);
                return [style.animationName, style.animationDuration, style.animationIterationCount];
            }).filter(([name]) => name !== 'none')
        };
    }) };
}

for (const [width, theme, motion] of [[1440, 'light', 'no-preference'], [320, 'dark', 'reduce']]) {
    test(`${width}px ${theme}: the catalog header alone refreshes book metadata`, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
        await page.route('**/api/**', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
            mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', endpoint, { json: response(original) });
        const main = await visit(page, 'agents-management');
        const row = name => main.getByRole('gridcell').getByText(name, { exact: true });
        await expect(row(original)).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const button = main.locator('.cs-page-header').getByRole('button', { name: '刷新', exact: true });
        const search = main.getByRole('textbox', { name: '搜索名称或文件名' });
        const busy = async () => await button.getAttribute('aria-busy') === 'true';
        const count = () => mockApi.calls('GET', endpoint).length;
        const initialReads = count();
        expect(initialReads).toBeGreaterThan(0);
        await expect.poll(busy).toBe(false);
        await expect(button).toHaveClass(/cs-refresh-button/);
        await expect(main.locator('.cs-page-header').getByRole('button')).toHaveCount(1);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await page.mouse.move(0, 0);

        async function checkTabs() {
            await expect(button).toBeFocused();
            await page.keyboard.press('Tab');
            await expect(search).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(button).toBeFocused();
        }
        await search.focus();
        await page.keyboard.press('Shift+Tab');
        await checkTabs();
        const idle = await observation(button);
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        mockApi.respond('GET', endpoint, async () => { await gate; return { json: response(revision) }; });
        let waiting;
        try {
            await page.keyboard.press('Enter');
            await expect.poll(count).toBe(initialReads + 1);
            await expect.poll(busy).toBe(true);
            await expect(button).toBeEnabled();
            await expect(button).toHaveCSS('pointer-events', 'none');
            await checkTabs();
            waiting = await observation(button);

            const box = await button.boundingBox();
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
            await expect(button).not.toBeFocused();
            await page.waitForTimeout(180);
            expect(count()).toBe(initialReads + 1);
            await page.mouse.move(0, 0);
            await search.focus();
            await page.keyboard.press('Shift+Tab');
            await expect(button).toBeFocused();
            for (const [index, key] of ['Enter', 'Space'].entries()) {
                await page.keyboard.press(key);
                await expect.poll(count).toBe(initialReads + index + 2);
                await expect(button).toBeFocused();
            }
            await expect(row(original)).toBeVisible();
        } finally {
            release();
        }
        await expect(row(revision)).toBeVisible();
        await expect.poll(busy).toBe(false);
        await checkTabs();
        const settled = await observation(button);
        mockApi.respond('GET', endpoint, { json: response(final) });
        await button.click();
        await expect(row(final)).toBeVisible();
        await expect(button).toBeFocused();
        expect(mockApi.calls('GET', endpoint).map(r => r.query)).toEqual(Array(initialReads + 4).fill(''));
        expect(mockApi.requests.every(r => r.method === 'GET' && allowed.has(r.path))).toBe(true);
        expect(mockApi.writes()).toEqual([]);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(page).toHaveURL(/#\/agents-management$/);

        const samples = [idle, waiting, settled];
        const result = { width, theme, motion, initialReads, added: count() - initialReads, samples };
        console.log('Agent catalog header', JSON.stringify(result));
        await info.attach('agent-refresh-observations', { body: JSON.stringify(result), contentType: 'application/json' });
        for (const sample of samples) expect(sample).toMatchObject({
            size: [76, 32], icon: ['16px', '16px'], typography: ['14px', '20px', '600'], radius: '6px',
            foreground: theme === 'light' ? 'rgb(56, 95, 198)' : 'rgb(155, 184, 255)',
            background: theme === 'light' ? 'rgba(36, 55, 88, 0.035)' : 'rgba(167, 184, 215, 0.043)',
            label: '刷新', focused: true, focusVisible: true
        });
        expect(samples.map(sample => sample.pointer)).toEqual(['auto', 'none', 'auto']);
        expect(samples.map(sample => sample.ariaBusy)).toEqual([null, 'true', null]);
        expect(samples.map(sample => sample.accessible.match(/button "([^"]+)"/)?.[1])).toEqual(['刷新', '刷新', '刷新']);
        expect(samples.map(sample => sample.animations)).toEqual([
            [], motion === 'reduce' ? [] : [['cs-refresh-turn', '0.6s', 'infinite']], []
        ]);
    });
}
