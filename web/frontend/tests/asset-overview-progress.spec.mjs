import { expect, label, test, visit } from './fixtures.mjs';

const stats = '/api/assets/stats';
const allowed = [
    '/api/auth/validate', '/api/notifications/summary', '/api/assets', stats
];

test.use({ appPermissions: ['auth:self', 'asset:read'], reducedMotion: 'reduce' });

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`ordinary record summary progress is labelled at ${width}px ${theme}`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.includes(pathname))) return route.fallback();
            mockApi.unexpected.push(request.method() + ' ' + pathname);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', '/api/assets', { json: { assets: [], total: 0 } });
        mockApi.respond('GET', stats, { json: {
            total: 20, protocols: [{ name: 'catalog', count: 5 }, { name: 'archive', count: 0 }],
            coverage: { rate: 80 }, observation: { rate: 0 }
        } });
        const main = await visit(page, 'asset-overview');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(main.getByText('5 · 25%', { exact: true })).toBeVisible();
        await expect(main.getByText('0 · 0%', { exact: true })).toBeVisible();
        const bars = main.getByRole('progressbar');
        await expect(bars).toHaveCount(4);
        const expected = [
            ['catalog', 25, '--semi-color-primary'], ['archive', 0, '--semi-color-primary'],
            [label('assets.overallCoverage'), 80, '--semi-color-success'], ['已有观察证据', 0, '--semi-color-success']
        ];
        for (const [index, [name, value, token]] of expected.entries()) {
            const bar = bars.nth(index);
            await expect(bar).toHaveCSS('height', '4px');
            await expect(bar).toHaveAttribute('aria-valuemin', '0');
            await expect(bar).toHaveAttribute('aria-valuemax', '100');
            await expect(bar).toHaveAttribute('aria-valuenow', String(value));
            const track = bar.locator('.semi-progress-track, .cs-progress-track');
            const fill = track.locator('.semi-progress-track-inner, .cs-progress-fill');
            const geometry = await fill.evaluate((el, colorToken) => {
                const probe = document.createElement('span');
                probe.style.backgroundColor = `var(${colorToken})`;
                el.parentElement.after(probe);
                const expectedColor = getComputedStyle(probe).backgroundColor;
                probe.remove();
                return [
                    Math.round(100 * el.getBoundingClientRect().width / el.parentElement.getBoundingClientRect().width),
                    getComputedStyle(el).backgroundColor,
                    expectedColor
                ];
            }, token);
            expect(geometry[0]).toBe(value);
            expect(geometry[1]).toBe(geometry[2]);
            await expect.soft(bar).toHaveAccessibleName(name, { timeout: 600 });
        }
        await expect(bars.nth(2)).toBeEmpty();
        await expect(bars.nth(3)).toBeEmpty();
        expect(mockApi.requests.every(req => req.method === 'GET' && allowed.includes(req.path))).toBe(true);
    });
}
