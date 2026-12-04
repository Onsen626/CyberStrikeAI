import { visitSectionFixture } from './retired-section.mjs';
import { expect, label, test } from './fixtures.mjs';

const path = '/api/system/update';
const response = commit => ({ status: { installed: true, commit } });

test.describe('installation information is read-only', () => {
    test.use({ appPermissions: ['auth:self', 'update:read'] });
    test('refresh preserves its focus and reads status without invoking an update', async ({ page, mockApi }) => {
        const allowed = ['/api/auth/validate', '/api/notifications/summary', path];
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.includes(pathname))) return route.fallback();
            mockApi.unexpected.push(request.method() + ' ' + pathname);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', path, { json: response('catalog-v1') });
        const main = await visitSectionFixture(page, 'update');
        await expect(main.getByText('catalog-v1', { exact: true })).toBeVisible();
        const refresh = main.getByRole('button', { name: /刷新$/ });
        const count = () => mockApi.calls('GET', path).length;
        const initial = count();
        const box = await refresh.boundingBox();
        expect([box.width, box.height]).toEqual([76, 32]);
        let finish;
        const pause = new Promise(resolve => { finish = resolve; });
        mockApi.respond('GET', path, async () => {
            await pause;
            return { json: response('catalog-v2') };
        });
        try {
            await refresh.press('Enter');
            await expect.poll(count).toBe(initial + 1);
            await expect(refresh).toBeFocused();
            await expect(refresh).toBeEnabled();
            await expect(refresh).toHaveCSS('pointer-events', 'none');
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
            expect(count()).toBe(initial + 1);
            await refresh.press('Space');
            await expect.poll(count).toBe(initial + 2);
            await expect(main.getByText('catalog-v1', { exact: true })).toBeVisible();
        } finally {
            finish();
        }
        await expect(main.getByText('catalog-v2', { exact: true })).toBeVisible();
        await expect(refresh).toBeFocused();
        await expect(refresh).not.toHaveCSS('pointer-events', 'none');
        expect(mockApi.requests.filter(req => req.method !== 'GET' || !allowed.includes(req.path))).toEqual([]);
        await expect.soft(refresh).toHaveClass(/cs-refresh-button/, { timeout: 700 });
        await expect(refresh).toHaveAccessibleName(label('common.refresh', '刷新'), { timeout: 700 });
    });
});
