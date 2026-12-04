import { visitSectionFixture } from './retired-section.mjs';
import { expect, label, test } from './fixtures.mjs';

const endpoint = '/api/system/update';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', endpoint]);
const snapshot = {
    status: { installed: true, branch: 'library-catalog', subject: '河岸图书馆书目', buildPending: false },
    needsRestart: false
};
const stopped = {
    id: 'library-catalog-stopped', state: 'failed', restartRequested: false,
    started: '2026-11-03T02:10:00Z', finished: '2026-11-03T02:10:21Z'
};
const message = '河岸图书馆的书目构建已停止：馆藏目录第七册缺少封面索引，原有书目保持可读。';
const reason = '书目资料不完整';
const items = Array.from({ length: 8 }, (_, index) => `书目明细 ${index + 1}：待补录`);
const inactive = 'a[href], button, input, select, textarea, [tabindex], [contenteditable="true"]';

async function showSnapshot(page, mockApi, { width, theme, job }) {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ colorScheme: theme });
    await page.route('**/*', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', endpoint, { json: { ...snapshot, job } });
    const main = await visitSectionFixture(page, 'update');
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    return main;
}

function checkReads(mockApi, hasReadPermission = true) {
    expect(mockApi.requests.filter(req => req.method !== 'GET' || !allowed.has(req.path))).toEqual([]);
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.calls('GET', endpoint).length > 0).toBe(hasReadPermission);
}

function measure(el) {
    const base = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const box = node => {
        const rect = node.getBoundingClientRect();
        return [rect.x - base.x, rect.y - base.y, rect.width, rect.height].map(Math.round);
    };
    return {
        box: box(el), font: [style.fontSize, style.lineHeight, style.fontFamily, style.color],
        background: style.backgroundColor, border: [style.borderTopWidth, style.borderTopColor, style.borderRadius],
        body: [...el.querySelectorAll('svg, ul, li')].map(node => [node.tagName, box(node)]),
        details: [...el.querySelectorAll('ul')].map(node => {
            const style = getComputedStyle(node);
            return [style.paddingInlineStart, style.marginBlockStart, style.listStyleType];
        })
    };
}

test.describe('read-only update feedback', () => {
    test.use({ appPermissions: ['auth:self', 'update:read'] });

    for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
        test(`${width}px ${theme}: stopped job shows the original message and only the first six details`, async ({ page, mockApi }) => {
            const main = await showSnapshot(page, mockApi, { width, theme, job: { ...stopped, failure: { message, reason, items } } });
            const alert = main.getByRole('alert').filter({ hasText: message });
            await expect(alert.getByText(message, { exact: true })).toBeVisible();
            await expect(alert.getByRole('list')).toHaveCount(1);
            await expect(alert.getByRole('listitem')).toHaveText(items.slice(0, 6));
            await expect(alert.getByText(reason, { exact: true })).toHaveCount(0);
            await expect(alert.locator(inactive)).toHaveCount(0);
            const panel = main.getByRole('tabpanel');
            await panel.focus();
            await expect(panel).toBeFocused();
            expect(await alert.evaluate(el => { el.focus(); return document.activeElement === el; })).toBe(false);
            await expect(panel).toBeFocused();
            await page.keyboard.press('Tab');
            await expect(main.getByRole('button', { name: label('common.refresh'), exact: true })).toBeFocused();
            const layout = await alert.evaluate(measure);
            const copy = await alert.getByText(message, { exact: true }).evaluate(measure);
            console.log('failure metrics', width, JSON.stringify(layout), JSON.stringify(copy));
            expect(layout.box.slice(2)).toEqual(width === 1440 ? [928, 192] : [324, 212]);
            expect(layout.background).toBe(theme === 'light' ? 'rgb(254, 242, 237)' : 'rgba(252, 114, 90, 0.2)');
            expect(layout.border).toEqual(['0px', 'rgb(220, 38, 37)', '0px']);
            expect(layout.body.slice(0, 2)).toEqual(width === 1440
                ? [['svg', [189, 86, 20, 20]], ['UL', [221, 46, 518, 120]]]
                : [['svg', [12, 96, 20, 20]], ['UL', [44, 66, 268, 120]]]);
            expect(layout.details).toEqual([['40px', '14px', 'disc']]);
            expect(copy.box.slice(2)).toEqual(width === 1440 ? [518, 20] : [268, 40]);
            expect(copy.font.slice(0, 2)).toEqual(['14px', '20px']);
            expect(copy.font[3]).toBe(theme === 'light' ? 'rgb(24, 23, 27)' : 'rgb(255, 255, 255)');
            checkReads(mockApi);
        });

        test(`${width}px ${theme}: empty snapshot shows plain no-record and unchecked notices`, async ({ page, mockApi }) => {
            const main = await showSnapshot(page, mockApi, { width, theme, job: null });
            for (const key of ['updateUi.versionUnchecked', 'update.noJob']) {
                const hint = main.getByText(label(key), { exact: true });
                await expect(hint).toBeVisible();
                await expect(hint).not.toHaveAttribute('tabindex');
                expect(await hint.evaluate(el => el.closest('button, a, [role="alert"]'))).toBeNull();
                const geometry = await hint.evaluate(measure);
                const ink = await hint.evaluate(el => {
                    const range = document.createRange();
                    range.selectNodeContents(el);
                    return [...range.getClientRects()].map(rect => Math.round(rect.height));
                });
                expect(ink).toHaveLength(1);
                expect(ink[0]).toBeGreaterThan(0);
                expect(ink[0]).toBeLessThanOrEqual(20);
                expect(geometry.box.slice(2)).toEqual([key === 'update.noJob' ? 98 : 126, ink[0]]);
                expect(geometry.font.slice(0, 2)).toEqual(['14px', '20px']);
                expect(geometry.font[3]).toBe(theme === 'light' ? 'rgb(89, 86, 96)' : 'rgb(161, 161, 170)');
            }
            await expect(main.getByRole('alert')).toHaveCount(0);
            checkReads(mockApi);
        });
    }

    test('stopped job falls back to the reason and omits a list when it has no details', async ({ page, mockApi }) => {
        const main = await showSnapshot(page, mockApi, { width: 1440, theme: 'light', job: { ...stopped, failure: { message: '', reason } } });
        const alert = main.getByRole('alert').filter({ hasText: reason });
        await expect(alert.getByText(reason, { exact: true })).toBeVisible();
        await expect(alert.getByRole('list')).toHaveCount(0);
        await expect(alert.locator(inactive)).toHaveCount(0);
        const layout = await alert.evaluate(measure);
        console.log('fallback metrics', JSON.stringify(layout));
        expect(layout.box.slice(2)).toEqual([928, 44]);
        checkReads(mockApi);
    });
});

test.describe('without update read permission', () => {
    test.use({ appPermissions: ['auth:self'] });
    test('does not request the snapshot or show job notices', async ({ page, mockApi }) => {
        const main = await showSnapshot(page, mockApi, { width: 1440, theme: 'light', job: null });
        await expect(main.getByRole('alert').filter({ hasText: 'update:read' })).toBeVisible();
        await expect(main.getByText(label('update.noJob'), { exact: true })).toHaveCount(0);
        checkReads(mockApi, false);
    });
});
