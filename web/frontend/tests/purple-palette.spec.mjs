import { readFileSync } from 'node:fs';
import { test, expect, visit, screenshot } from './fixtures.mjs';

const registry = readFileSync(new URL('../src/pages/registry.js', import.meta.url), 'utf8');
const pages = [...registry.matchAll(/import\('\.[/]([^']+)'\)/g)].map(match => match[1]);

function luminance(hex) {
    const rgb = hex.replace('#', '').replace(/^([0-9a-f])([0-9a-f])([0-9a-f])$/i, '$1$1$2$2$3$3').match(/../g);
    const [r, g, b] = rgb.map(x => parseInt(x, 16) / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
    const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (light + .05) / (dark + .05);
}

for (const width of [1440, 390]) for (const scheme of ['light', 'dark']) {
    test.describe(`${width}px ${scheme}`, () => {
        test.use({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce' });
        test('Penny theme keeps both component libraries and readable surfaces consistent', async ({ page }) => {
            await visit(page, 'dashboard');
            const vars = await page.evaluate(() => {
                const css = getComputedStyle(document.body);
                return Object.fromEntries(['fluid-accent', 'semi-color-primary', 'focus-ring', 'semi-color-focus-border', 'cs-canvas',
                    'cs-card', 'cs-inset', 'cs-selected', 'cs-body-text', 'cs-secondary', 'penny-on-primary'].map(key => [key, css.getPropertyValue('--' + key).trim()]));
            });
            expect(vars['fluid-accent']).toBe(scheme === 'dark' ? '#a765f7' : '#6601e5');
            expect(vars['semi-color-primary']).toBe('#7c3aed');
            expect(vars['focus-ring']).toBe(scheme === 'dark' ? '#c0c0c8' : '#3f3f46');
            expect(vars['semi-color-focus-border']).toBe(vars['focus-ring']);
            expect(contrast(vars['focus-ring'], vars['cs-selected'])).toBeGreaterThanOrEqual(3);
            for (const bg of ['cs-canvas', 'cs-card', 'cs-inset']) {
                expect(contrast(vars[bg], vars['cs-body-text'])).toBeGreaterThanOrEqual(7);
                expect(contrast(vars[bg], vars['cs-secondary'])).toBeGreaterThanOrEqual(4.5);
            }
            expect(contrast(vars['penny-on-primary'], vars['semi-color-primary'])).toBeGreaterThanOrEqual(4.5);
            await page.evaluate(async () => {
                const { mountButtons } = await import('/static/app/tests/fixtures/palette-buttons.jsx');
                const host = document.createElement('div');
                document.querySelector('main').prepend(host);
                mountButtons(host);
            });
            for (const library of ['Fluid', 'Semi']) {
                const button = page.getByRole('button', {name: library + ' primary', exact: true});
                const surface = library === 'Fluid' ? button.locator(':scope > [aria-hidden="true"]').first() : button;
                await expect(button).toHaveCSS('color', 'rgb(255, 255, 255)');
                await expect(surface).toHaveCSS('background-color', 'rgb(124, 58, 237)');
            }
            const dark = scheme === 'dark';
            await expect(page.getByRole('banner')).toHaveCSS('background-color', dark ? 'rgb(24, 23, 27)' : 'rgb(245, 244, 247)');
            const card = page.locator('.cs-section-card').first();
            await expect(card).toHaveCSS('background-color', dark ? 'rgb(26, 26, 36)' : 'rgb(255, 255, 255)');
            await expect(card).toHaveCSS('border-radius', '12px');
            await expect(card).not.toHaveCSS('box-shadow', 'none');
        });
        test('renders every registered page with local records', async ({ page, mockApi }, info) => {
            test.setTimeout(360_000);
            for (const id of pages) {
                await test.step(id, async () => {
                    await visit(page, id);
                    await page.evaluate(() => document.fonts.ready);
                    const glyphs = page.locator('svg[data-penny-icon]');
                    const stats = await glyphs.evaluateAll(nodes => ({
                        count: nodes.length,
                        invalid: nodes.filter(el => !el.classList.contains('tabler-icon') ||
                            el.closest('.semi-icon') || getComputedStyle(el).strokeWidth !== '1.5px' ||
                            !el.querySelector('path, circle, rect, line, polygon, polyline, ellipse')).map(el => el.outerHTML.slice(0,170)),
                    }));
                    expect(stats.count).toBeGreaterThan(0);
                    expect(stats.invalid).toEqual([]);
                    if (width === 1440) {
                        const navIcon = page.getByRole('complementary').getByRole('button', { name: 'Chat', exact: true }).locator('svg');
                        await expect(navIcon).toHaveCSS('width', '18px');
                        await expect(navIcon).toHaveCSS('height', '18px');
                    }
                    await screenshot(page, info, id);
                });
            }
            expect(mockApi.writes()).toEqual([]);
        });
    });
}
