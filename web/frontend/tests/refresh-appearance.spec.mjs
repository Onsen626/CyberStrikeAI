import { expect, test, visit } from './fixtures.mjs';

const cases = [
    {
        pageId: 'knowledge-retrieval-logs', path: '/api/knowledge/retrieval-logs', query: '?limit=50', permission: 'knowledge:read',
        payload: query => ({ logs: [{ id: 'library-reading', query, retrievedItems: [{ title: '河岸书目' }] }] })
    },
    {
        pageId: 'skills-monitor', path: '/api/skills/stats', query: '', permission: 'skills:read',
        payload: skill_name => ({
            stats: [{ skill_name, total_calls: 1, success_calls: 1 }],
            total_skills: 1, total_calls: 1, total_success: 1
        })
    }
];

async function measure(el) {
    // The outline color transitions on the button; the loading glyph spins on a child.
    await Promise.allSettled(el.getAnimations().map(animation => animation.finished));
    const css = getComputedStyle(el);
    const { width, height } = el.getBoundingClientRect();
    const surface = el.querySelector(':scope > span[aria-hidden="true"]');
    const glyph = getComputedStyle(el.querySelector('svg'));
    return {
        size: [width, height],
        glyph: [glyph.width, glyph.height],
        type: [css.fontSize, css.lineHeight, css.fontWeight],
        padding: [css.paddingInlineStart, css.paddingInlineEnd],
        radius: css.borderRadius,
        foreground: css.color,
        surface: surface ? getComputedStyle(surface).backgroundColor : css.backgroundColor,
        outline: css.outlineStyle === 'none' ? null : [css.outlineStyle, css.outlineWidth, css.outlineColor, css.outlineOffset],
        focusShadow: css.boxShadow,
        focusVisible: el.matches(':focus-visible')
    };
}

for (const spec of cases) {
    test.describe(spec.pageId, () => {
        test.use({ appPermissions: ['auth:self', spec.permission] });

        for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
            test(`${width}px ${theme}: refresh appearance at rest, with focus, and while waiting`, async ({ page, mockApi }) => {
                const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', spec.path]);
                await page.setViewportSize({ width, height: 850 });
                await page.emulateMedia({ colorScheme: theme });
                await page.route('**/*', route => {
                    const request = route.request(), { pathname } = new URL(request.url());
                    if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
                    mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
                    return route.abort('blockedbyclient');
                });
                const first = '河岸图书馆馆藏分类';
                const next = '河岸图书馆馆藏分类修订';
                mockApi.respond('GET', spec.path, { json: spec.payload(first) });
                const main = await visit(page, spec.pageId);
                await expect(main.getByText(first, { exact: true })).toBeVisible();
                await expect(main.getByRole('button', { name: /删除|清空/ })).toHaveCount(0);
                const refresh = main.getByRole('button', { name: /刷新$/ });
                const before = mockApi.calls('GET', spec.path).map(call => call.query);
                expect(before.length).toBeGreaterThan(0);
                expect(before.every(query => query === spec.query)).toBe(true);
                const rest = await refresh.evaluate(measure);

                await page.keyboard.press('Tab');
                await refresh.focus();
                await expect(refresh).toBeFocused();
                const focused = await refresh.evaluate(measure);
                let release;
                const delay = new Promise(resolve => { release = resolve; });
                mockApi.respond('GET', spec.path, async () => {
                    await delay;
                    return { json: spec.payload(next) };
                });
                try {
                    await page.keyboard.press('Enter');
                    await expect.poll(() => mockApi.calls('GET', spec.path).map(call => call.query)).toEqual([...before, spec.query]);
                    await expect(refresh).toBeFocused();
                    await expect(refresh).toBeEnabled();
                    await expect(refresh).toHaveCSS('pointer-events', 'none');
                    const pending = await refresh.evaluate(measure);
                    console.log('appearance', spec.pageId, theme, JSON.stringify({ rest, focused, pending }));
                    const shared = {
                        size: [76, 32], glyph: ['16px', '16px'], type: ['14px', '20px', '600'], padding: ['12px', '12px'],
                        radius: '6px',
                        foreground: theme === 'light' ? 'rgb(56, 95, 198)' : 'rgb(155, 184, 255)',
                        surface: theme === 'light' ? 'rgba(36, 55, 88, 0.035)' : 'rgba(167, 184, 215, 0.043)',
                        focusShadow: 'none'
                    };
                    expect(rest).toEqual({ ...shared, outline: null, focusVisible: false });
                    expect(focused).toEqual({
                        ...shared, focusVisible: true,
                        outline: ['solid', '2px', theme === 'light' ? 'rgb(214, 226, 255)' : 'rgb(50, 72, 109)', '3px']
                    });
                    expect(pending).toEqual(focused);
                } finally { release(); }

                await expect(main.getByText(next, { exact: true })).toBeVisible();
                await expect(refresh).toBeFocused();
                expect(mockApi.requests.filter(req => req.method !== 'GET' || !allowed.has(req.path))).toEqual([]);
                expect(mockApi.writes()).toEqual([]);
            });
        }
    });
}
