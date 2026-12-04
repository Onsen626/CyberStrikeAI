import { visitSectionFixture } from './retired-section.mjs';
import { expect, label, test } from './fixtures.mjs';

const names = ['refresh', 'preview', 'cleanNow', 'save'].map(key => label('settingsStorage.' + key));
const meta = '/api/storage/meta', status = '/api/storage/status';

for (const preset of [
    { title: 'desktop editor', width: 1440, theme: 'light', clean: true, save: true },
    { title: 'narrow editor', width: 390, theme: 'dark', clean: true, save: true },
    { title: 'policy editor only', width: 1440, theme: 'light', clean: false, save: true },
    { title: 'archive reader', width: 390, theme: 'dark', clean: false, save: false }
]) {
    test.describe(preset.title, { tag: preset.width === 390 ? ['@mobile'] : [] }, () => {
        test.use({ viewport: { width: preset.width, height: 900 }, colorScheme: preset.theme,
            appPermissions: ['auth:self', 'config:read', 'storage:read', ...(preset.clean ? ['storage:write'] : []),
                ...(preset.save ? ['config:write'] : [])] });
        test('only inspects sizes, permissions and tab order without activating any action', async ({ page, mockApi }, info) => {
            const blocked = [];
            const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', meta, status]);
            await page.route('**/api/**', route => {
                const req = route.request(), url = new URL(req.url());
                if (req.method() === 'GET' && allowed.has(url.pathname) &&
                    (![meta, status].includes(url.pathname) || !url.search)) return route.fallback();
                blocked.push(req.method() + ' ' + url.pathname + url.search);
                return route.abort('blockedbyclient');
            });
            mockApi.respond('GET', meta, { json: { categories: [{ key: 'book-archive', label: '书目档案' }] } });
            mockApi.respond('GET', status, { json: { categories: [{ key: 'book-archive', units: 3 }] } });
            const main = await visitSectionFixture(page, 'storage');
            await expect(main.getByText('书目档案', { exact: true })).toBeVisible();
            const buttons = names.map(name => main.getByRole('button', { name, exact: true }));
            const enabled = [true, preset.clean, preset.clean, preset.save];
            for (const [index, button] of buttons.entries()) await expect(button).toBeEnabled({ enabled: enabled[index] });
            const boxes = await Promise.all(buttons.map(button => button.boundingBox()));
            const layout = boxes.map(({x, y, width, height}) => ({
                x: x - boxes[0].x, y: y - boxes[0].y, width, height
            }));
            expect(layout.map(({width,height}) => [width,height])).toEqual([[104,32], [108,32], [80,32], [80,32]]);
            expect(layout.slice(0, 3).map(({ x, y }) => [x, y])).toEqual([[0,0],[112,0],[228,0]]);
            await info.attach('storage-button-layout', { body: JSON.stringify(layout), contentType: 'application/json' });
            await buttons[0].focus();
            await expect(buttons[0]).toBeFocused();
            for (const [index, button] of buttons.entries()) {
                if (index === 0 || !enabled[index]) continue;
                await page.keyboard.press('Tab');
                await expect(button).toBeFocused();
            }
            expect(blocked).toEqual([]);
            expect(mockApi.writes()).toEqual([]);
        });
    });
}
