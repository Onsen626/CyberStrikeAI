import { expect, label, test, visit } from './fixtures.mjs';

const list = '/api/monitor', stats = list + '/stats', timeline = list + '/calls-timeline';
const reads = [list, stats, timeline];
const allowed = new Set([...reads, '/api/auth/validate', '/api/notifications/summary']);
const summary = { totalCalls: 24, successCalls: 24, failedCalls: 0, runningCalls: 0, toolCount: 0 };
const payloads = {
    [list]: { executions: [], total: 0, page: 1, retentionDays: 30, summary },
    [stats]: { summary, topTools: [] },
    [timeline]: { points: [], summary: { totalCalls: 24, peak: 0 } }
};

test.use({ appPermissions: ['auth:self', 'mcp:read', 'monitor:read'] });

for (const [width, theme, motion] of [[1440, 'light', 'no-preference'], [390, 'dark', 'reduce']]) {
    test(`${width}px ${theme} ${motion}: only the header reads the library summary`, async ({ page, mockApi }, info) => {
        await page.clock.install();
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
            mockApi.unexpected.push(`Unexpected request in monitor refresh test: ${request.method()} ${pathname}`);
            return route.abort();
        });

        let gate;
        for (const path of reads) mockApi.respond('GET', path, async () => {
            if (path === list && gate) await gate;
            return { json: payloads[path] };
        });
        const main = await visit(page, 'mcp-monitor');
        const button = main.locator('.cs-page-header').getByRole('button').filter({ hasText: label('common.refresh') });
        const loading = () => button.evaluate(el => el.getAttribute('aria-busy') === 'true' || el.classList.contains('semi-button-loading'));
        await expect.poll(loading).toBe(false);
        await expect(button).toBeVisible();
        const candidate = await button.evaluate(el => el.classList.contains('cs-refresh-button'));
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        // Pause after route loading so automatic reads cannot enter the manual measurements.
        await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 500));

        const counters = () => reads.map(path => mockApi.calls('GET', path).length);
        const starting = counters();
        expect(starting.every(n => n > 0)).toBe(true);
        const samples = [];
        const geometry = async phase => ({
            accessibility: (await button.ariaSnapshot()).split('\n')[0],
            ...await button.evaluate((el, phase) => {
                const b = el.getBoundingClientRect();
                const style = getComputedStyle(el);
                const icon = getComputedStyle(el.querySelector('svg'));
                const animations = [...el.querySelectorAll('*')].map(node => {
                    const css = getComputedStyle(node);
                    return [css.animationName, css.animationDuration, css.animationIterationCount];
                }).filter(([name]) => name !== 'none');
                return {
                    phase, size: [b.width, b.height], icon: [icon.width, icon.height],
                    font: [style.fontSize, style.lineHeight, style.fontWeight],
                    label: el.textContent.trim(), focused: document.activeElement === el,
                    focusVisible: el.matches(':focus-visible'), enabled: !el.disabled,
                    pointer: style.pointerEvents, animations,
                    hasReducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
                    ariaBusy: el.getAttribute('aria-busy')
                };
            }, phase)
        });
        const deltaFrom = before => counters().map((value, index) => value - before[index]);
        const activity = [];
        async function act(name, action, readsExpected) {
            const before = counters();
            await action();
            if (readsExpected !== undefined) await expect.poll(() => deltaFrom(before)).toEqual(readsExpected);
            // Allow input events and their network dispatch to reach the mock before measuring a no-op.
            else await page.waitForTimeout(180);
            activity.push({ name, requests: deltaFrom(before), focused: await button.evaluate(el => document.activeElement === el) });
        }
        const mouseOnButton = async () => {
            const { x, y, width, height } = await button.boundingBox();
            await page.mouse.click(x + width / 2, y + height / 2);
        };
        const oneRead = [1, 1, 1];
        await info.attach('refresh-idle', { body: await button.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
        await button.focus();
        samples.push(await geometry('idle'));
        let release;
        gate = new Promise(resolve => { release = resolve; });
        try {
            await act('idle Enter', () => page.keyboard.press('Enter'), oneRead);
            await expect.poll(loading).toBe(true);
            samples.push(await geometry('pending'));
            await info.attach('refresh-pending', { body: await button.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
            await act('pending pointer', mouseOnButton);
            await button.focus();
            await page.keyboard.press('Tab');
            const tabLeft = await button.evaluate(el => el !== document.activeElement);
            await page.keyboard.press('Shift+Tab');
            activity.push({ name: 'pending tab out and back', tabLeft, focused: await button.evaluate(el => el === document.activeElement) });
            await act('pending Enter', () => page.keyboard.press('Enter'), oneRead);
            await act('pending Space', () => page.keyboard.press('Space'), oneRead);
            await expect.poll(loading).toBe(true);
        } finally {
            gate = null;
            release();
        }
        await expect.poll(loading).toBe(false);
        samples.push(await geometry('settled'));
        await act('settled pointer', mouseOnButton, oneRead);
        await expect.poll(loading).toBe(false);
        const parameters = reads.map(path => mockApi.calls('GET', path).map(call => call.query));
        await info.attach('refresh-observations', { body: JSON.stringify({ samples, activity, starting, parameters }), contentType: 'application/json' });
        for (const sample of samples) expect(sample).toMatchObject({
            size: [76, 32], icon: ['16px', '16px'], font: ['14px', '20px', '600'], label: '刷新',
            focused: true, focusVisible: true, enabled: true, hasReducedMotion: motion === 'reduce'
        });
        expect(samples.map(sample => sample.pointer)).toEqual(['auto', 'none', 'auto']);
        expect(samples.map(sample => sample.ariaBusy)).toEqual([null, candidate ? 'true' : null, null]);
        const idleName = candidate ? '刷新' : 'refresh 刷新';
        expect(samples[0].accessibility).toContain(`button "${idleName}"`);
        expect(samples[1].accessibility).toContain('button "刷新"');
        expect(samples[2].accessibility).toContain(`button "${idleName}"`);
        expect(samples[1].animations).toEqual(candidate && motion === 'reduce' ? [] :
            [[candidate ? 'cs-refresh-turn' : 'semi-animation-rotate', '0.6s', 'infinite']]);
        expect(activity[1]).toMatchObject({ requests: [0, 0, 0], focused: false });
        expect(activity[2]).toMatchObject({ tabLeft: true, focused: true });
        expect(counters()).toEqual(starting.map(value => value + 4));
        for (const [index, query] of ['?page=1&page_size=20', '?top=12', '?range=7d'].entries()) {
            expect([...new Set(parameters[index])]).toEqual([query]);
        }
        expect(mockApi.writes()).toEqual([]);
        await expect(page).toHaveURL(/#\/mcp-monitor$/);
    });
}
