import { openHistoryDrawer } from './chat-history-helpers.mjs';
import { conversationListFixture, expect, label, STAMP, test, visit } from './fixtures.mjs';

const endpoint = '/api/conversations';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', endpoint]);
const initial = { id: 'library-catalog', title: '馆藏目录初稿', updatedAt: STAMP };
const revised = { ...initial, title: '馆藏目录修订版' };
const refreshLabel = label('chat.refreshConversationList', '刷新会话列表');
const groupLabel = label('chat.defaultWorkspace', '默认工作区');

test.use({ appPermissions: ['auth:self', 'chat:read'] });

for (const [width, colorScheme, hasTouch] of [[1440, 'light', false], [390, 'dark', true]]) {
    test.describe(`history refresh at ${width}px`, () => {
        test.use({ viewport: { width, height: 900 }, colorScheme, hasTouch, reducedMotion: 'reduce' });

        test('keeps history and accepts a second activation while a read is pending', async ({ page, mockApi }) => {
            const detailPath = '/api/conversations/' + initial.id;
            allowed.add(detailPath);
            allowed.add(detailPath + '/plan-tasks');
            mockApi.respond('GET', detailPath, { json: { ...initial, messages: [] } });
            mockApi.respond('GET', detailPath + '/plan-tasks', { json: { tasks: [] } });
            await page.route('**/api/**', route => {
                const request = route.request(), path = new URL(request.url()).pathname;
                if (request.method() === 'GET' && allowed.has(path)) return route.fallback();
                mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
                return route.abort('blockedbyclient');
            });
            mockApi.respond('GET', '/api/projects', { json: { projects: [] } });
            mockApi.respond('GET', endpoint, (_, url) => ({
                json: conversationListFixture([initial], url)
            }));
            const main = await visit(page, 'chat');
            await openHistoryDrawer(page);
            const sidebar = page.locator('.chat-sidebar-inner:visible');
            const refresh = sidebar.getByRole('button', { name: refreshLabel, exact: true });
            const select = sidebar.getByRole('combobox');
            const group = sidebar.getByRole('button', { name: groupLabel + ' 1', exact: true });
            const oldRow = sidebar.getByText(initial.title, { exact: true });
            const getReads = () => mockApi.calls('GET', endpoint);
            await expect(oldRow).toBeVisible();
            await expect(refresh).toHaveAttribute('title', refreshLabel);
            const size = await refresh.boundingBox();
            const glyph = await refresh.locator('svg').boundingBox();
            const measureStyle = () => refresh.evaluate(el => {
                const css = getComputedStyle(el);
                return { color: css.color, outline: [css.outlineWidth, css.outlineStyle, css.outlineColor, css.outlineOffset], radius: css.borderRadius };
            });
            console.log('history refresh at rest', width, JSON.stringify({ size, glyph, style: await measureStyle() }));
            const initialStyle = await measureStyle();
            expect(initialStyle.radius).toBe('6px');
            expect(initialStyle.color).toBe(hasTouch ? 'rgb(255, 255, 255)' : 'rgb(102, 1, 229)');
            expect(size.width).toBe(24);
            expect(size.height).toBe(24);
            expect(glyph.width).toBe(16);
            expect(glyph.height).toBe(16);
            expect(glyph.y - size.y).toBeCloseTo(4, 1);
            if (!hasTouch) {
                await select.press('Tab');
                await expect(refresh).toBeFocused();
                console.log('history refresh with focus', width, JSON.stringify(await measureStyle()));
                expect((await measureStyle()).outline).toEqual(['2px', 'solid', colorScheme === 'dark' ? 'rgb(192, 192, 200)' : 'rgb(63, 63, 70)', '3px']);
                await page.keyboard.press('Tab');
                await expect(group).toBeFocused();
                await page.keyboard.press('Shift+Tab');
                await expect(refresh).toBeFocused();
            }

            let release;
            const gate = new Promise(resolve => { release = resolve; });
            mockApi.respond('GET', endpoint, async (_, url) => {
                await gate;
                return { json: conversationListFixture([revised], url) };
            });
            const before = getReads().length;
            const added = () => getReads().slice(before);
            const activations = hasTouch ? ['tap', 'tap'] : ['Enter', 'Space', 'click'];
            try {
                for (const [i, action] of activations.entries()) {
                    if (action === 'tap') await refresh.tap();
                    else if (action === 'click') await refresh.click();
                    else await page.keyboard.press(action);
                    await expect.poll(() => added().length).toBe(i + 1);
                    await expect(refresh).toBeEnabled();
                    if (!hasTouch) await expect(refresh).toBeFocused();
                    await expect(oldRow).toBeVisible();
                }
                expect(added().every(call => !call.fulfilled)).toBe(true);
                expect(added().map(call => call.query)).toEqual(activations.map(() =>
                    '?limit=20&offset=0&project_id=__none__&group_by_project=1'
                ));
            } finally { release(); }
            await expect(sidebar.getByText(revised.title, { exact: true })).toBeVisible();
            await expect(page).toHaveURL(url => url.hash === '#/chat?conversation=' + initial.id);
            expect(mockApi.writes()).toEqual([]);
        });
    });
}
