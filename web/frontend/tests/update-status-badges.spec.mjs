import { visitSectionFixture } from './retired-section.mjs';
import { expect, label, test } from './fixtures.mjs';

const url = '/api/system/update';
const snapshot = {
    status: {
        installed: true, canBuild: false, hasBinary: true, buildPending: false,
        commit: '0123456789abcdef', branch: 'library-catalog'
    },
    needsRestart: true,
    binaryBuiltAt: '2026-03-02T03:04:05Z'
};
const facts = [
    ['update.gitTree', '是', 'green'],
    ['update.toolchainFound', '否', 'grey'],
    ['update.binaryPresent', '是', 'green'],
    ['updateUi.buildPending', '否', 'grey'],
    ['update.restartPending', '是', 'amber']
];

test.use({ appPermissions: ['auth:self', 'update:read'] });

for (const [theme, width, job] of [['light', 1440, 'failed'], ['dark', 390, 'future-state']]) {
    test(`read-only update snapshot: ${theme} ${width}px installation and job statuses`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 850 });
        await page.emulateMedia({ colorScheme: theme });
        mockApi.respond('GET', url, { json: { ...snapshot, job: { id: 'library-build-001', kind: 'apply', state: job } } });
        const allowed = ['/api/auth/validate', '/api/notifications/summary', url];
        await page.route('**/*', route => {
            const request = route.request();
            const path = new URL(request.url()).pathname;
            if (request.method() === 'GET' && (!path.startsWith('/api/') || allowed.includes(path))) return route.fallback();
            mockApi.unexpected.push(request.method() + ' ' + path);
            return route.abort('blockedbyclient');
        });
        const main = await visitSectionFixture(page, 'update');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const pair = key => main.locator('.cs-description-pair').filter({
            has: page.getByText(label(key, '需重启激活'), { exact: true })
        }).locator('dd');
        const badges = [];
        for (const [key, text, tone] of facts) {
            const field = pair(key);
            const badge = field.getByText(text, { exact: true });
            await expect(badge).toBeVisible();
            badges.push([badge, tone]);
        }
        await expect(main.getByText('0123456789ab', { exact: true })).toBeVisible();
        await expect(main.getByText('library-catalog', { exact: true })).toBeVisible();
        await expect(pair('update.restartPending')).toContainText(/2026/);
        await expect(main.getByText(label('updateUi.versionUnchecked'), { exact: true })).toBeVisible();
        const jobPanel = main.locator('.cs-section-card').filter({
            has: page.getByText(label('update.jobTitle'), { exact: true })
        });
        const jobBadge = jobPanel.getByText(label(job === 'failed' ? 'update.stateFailed' : 'update.stateUnknown'), { exact: true });
        await expect(jobBadge).toBeVisible();
        badges.push([jobBadge, job === 'failed' ? 'red' : 'grey']);
        for (const [badge, tone] of badges) {
            const display = badge.locator('xpath=ancestor-or-self::*[contains(concat(" ", normalize-space(@class), " "), " settings-update-badge ") or contains(concat(" ", normalize-space(@class), " "), " semi-tag ")][1]');
            const metrics = await display.evaluate((el, shade) => {
                const sample = document.createElement('span');
                sample.style.color = `rgb(var(--semi-${shade}-8))`;
                sample.style.backgroundColor = `rgba(var(--semi-${shade}-5), 0.15)`;
                el.after(sample);
                const expected = getComputedStyle(sample);
                const actual = getComputedStyle(el);
                const result = [actual.color === expected.color, actual.backgroundColor === expected.backgroundColor];
                sample.remove();
                return result;
            }, tone);
            expect(metrics).toEqual([true, true]);
            await expect(display).toHaveCSS('height', '20px');
            await expect(display).toHaveCSS('font-size', '12px');
            await expect.soft(display).toHaveClass(/settings-update-badge/, { timeout: 500 });
        }
        expect(mockApi.writes()).toEqual([]);
        expect(mockApi.requests.filter(req => !allowed.includes(req.path))).toEqual([]);
    });
}
