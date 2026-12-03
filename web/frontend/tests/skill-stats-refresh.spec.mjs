import { expect, test, visit } from './fixtures.mjs';

const path = '/api/skills/stats';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', path]);
const initialName = '图书分类目录第一册';
const refreshedName = '图书分类目录修订版';
const pointerName = '图书分类目录校订版';
const response = skill_name => ({
    stats: [{ skill_name, total_calls: 4, success_calls: 4, failed_calls: 0 }],
    total_skills: 1, total_calls: 4, total_success: 4
});

test.use({ appPermissions: ['auth:self', 'skills:read'] });

async function setup(page, mockApi, width, theme) {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme: theme });
    await page.route('**/*', route => {
        const request = route.request(), { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', path, { json: response(initialName) });
    const main = await visit(page, 'skills-monitor');
    await expect(main.getByText(initialName, { exact: true })).toBeVisible();
    return { main, refresh: main.getByRole('button', { name: /刷新$/ }) };
}

function style(el) {
    const { width, height } = el.getBoundingClientRect();
    const css = getComputedStyle(el);
    const svg = el.querySelector('svg');
    const glyph = svg && getComputedStyle(svg);
    const surface = el.querySelector(':scope > span[aria-hidden="true"]');
    return {
        box: [width, height], glyph: glyph && [glyph.width, glyph.height],
        font: [css.fontSize, css.lineHeight, css.fontWeight], padding: [css.paddingInlineStart, css.paddingInlineEnd],
        color: css.color, background: surface ? getComputedStyle(surface).backgroundColor : css.backgroundColor,
        radius: css.borderRadius
    };
}

test.afterEach(async ({ page, mockApi }) => {
    expect(mockApi.requests.filter(req => req.method !== 'GET' || !allowed.has(req.path))).toEqual([]);
    expect(mockApi.writes()).toEqual([]);
    await expect(page).toHaveURL(/\/skills-monitor$/);
});

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: waiting suppresses pointer sends and keeps keyboard refreshes`, async ({ page, mockApi }) => {
        const { main, refresh } = await setup(page, mockApi, width, theme);
        const reads = () => mockApi.calls('GET', path).map(entry => entry.query);
        const original = reads();
        expect(original.length).toBeGreaterThan(0);
        expect(original.every(query => query === '')).toBe(true);
        await expect(main.getByRole('button', { name: /清空/ })).toHaveCount(0);
        const idle = await refresh.evaluate(style);
        console.log('idle', width, JSON.stringify(idle), 'initial reads', JSON.stringify(original));

        let release;
        const waiting = new Promise(resolve => { release = resolve; });
        mockApi.respond('GET', path, async () => { await waiting; return { json: response(refreshedName) }; });
        try {
            await refresh.press('Enter');
            await expect.poll(reads).toEqual([...original, '']);
            await expect(refresh).toBeEnabled();
            await expect(refresh).toBeFocused();
            await expect(refresh).toHaveCSS('pointer-events', 'none');
            await expect(refresh.getByText('刷新', { exact: true })).toBeVisible();
            const pending = await refresh.evaluate(style);
            console.log('pending', width, JSON.stringify(pending));
            expect(idle).toEqual({
                box: [76, 32], glyph: ['16px', '16px'], font: ['14px', '20px', '600'], padding: ['12px', '12px'],
                color: theme === 'light' ? 'rgb(56, 95, 198)' : 'rgb(155, 184, 255)',
                background: theme === 'light' ? 'rgba(36, 55, 88, 0.035)' : 'rgba(167, 184, 215, 0.043)',
                radius: '6px'
            });
            expect(pending).toEqual(idle);
            await refresh.press('Enter');
            await expect.poll(reads).toEqual([...original, '', '']);
            await expect(refresh).toBeFocused();

            const box = await refresh.boundingBox();
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
            await expect(refresh).not.toBeFocused();
            expect(reads()).toEqual([...original, '', '']);
            await refresh.press('Space');
            await expect.poll(reads).toEqual([...original, '', '', '']);
            await expect(refresh).toBeFocused();
            await expect(main.getByText(initialName, { exact: true })).toBeVisible();
        } finally { release(); }
        await expect(main.getByText(refreshedName, { exact: true })).toBeVisible();
        await expect(refresh).toBeFocused();
        await expect(refresh).not.toHaveCSS('pointer-events', 'none');

        mockApi.respond('GET', path, { json: response(pointerName) });
        await refresh.click();
        await expect(main.getByText(pointerName, { exact: true })).toBeVisible();
        await expect(refresh).toBeFocused();
        expect(reads()).toEqual([...original, '', '', '', '']);
        console.log('final reads', width, JSON.stringify(reads()));
    });
}
