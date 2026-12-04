import { openHistoryDrawer } from './chat-history-helpers.mjs';
import { conversationListFixture, expect, label, STAMP, test, visit } from './fixtures.mjs';

const east = { id: 'library-east', name: '东馆书目' };
const west = { id: 'library-west', name: '西馆书目' };
const notes = [
    { id: 'central-note', title: '总馆藏书登记', projectId: '' },
    { id: 'edition-one', title: '馆藏精校目录', projectId: east.id },
    { id: 'edition-two', title: '借阅流程讨论', projectId: east.id },
    { id: 'edition-three', title: '西馆书目记录', projectId: west.id }
].map(note => ({ ...note, updatedAt: STAMP }));
const endpoint = '/api/conversations';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', endpoint]);
const allProjects = label('chat.filterAllProjects', '全部项目');
const clearLabel = label('common.clearSearch', '清除搜索');
test.use({ appPermissions: ['auth:self', 'chat:read'] });

for (const [width, colorScheme, hasTouch] of [[1440, 'light', false], [390, 'dark', true]]) {
    test.describe(`sidebar filters at ${width}px`, () => {
        test.use({ viewport: { width, height: 900 }, colorScheme, hasTouch, reducedMotion: 'reduce' });
        test('keeps project filtering and delayed search, and exposes the clear control', async ({ page, mockApi }) => {
            const detailPath = '/api/conversations/' + notes[0].id;
            allowed.add(detailPath);
            allowed.add(detailPath + '/plan-tasks');
            mockApi.respond('GET', detailPath, { json: { ...notes[0], messages: [] } });
            mockApi.respond('GET', detailPath + '/plan-tasks', { json: { tasks: [] } });
            await page.route('**/api/**', route => {
                const request = route.request(), path = new URL(request.url()).pathname;
                if (request.method() === 'GET' && allowed.has(path)) return route.fallback();
                mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
                return route.abort('blockedbyclient');
            });
            mockApi.respond('GET', '/api/projects', { json: { projects: [east, west] } });
            mockApi.respond('GET', endpoint, (_, query) => ({ json: conversationListFixture(notes, query) }));
            const main = await visit(page, 'chat');
            await openHistoryDrawer(page);
            const sidebar = page.locator('.chat-sidebar-inner:visible');
            const textbox = sidebar.getByRole('textbox', { name: label('chat.searchHistory', '搜索历史对话'), exact: true });
            const projectFilterLabel = label('chat.filterByProject', '按项目过滤');
            const select = sidebar.getByRole('combobox', { name: projectFilterLabel, exact: true });
            const clear = sidebar.getByRole('button', { name: clearLabel, exact: true });
            const listbox = page.getByRole('listbox');
            const allOption = listbox.getByRole('option', { name: allProjects, exact: true });
            const eastOption = listbox.getByRole('option', { name: east.name, exact: true });
            const requestCount = () => mockApi.calls('GET', endpoint).length;
            const lastRead = () => new URLSearchParams(mockApi.calls('GET', endpoint).at(-1).query);
            const point = note => sidebar.getByText(note.title, { exact: true });
            const touchOrClick = control => hasTouch ? control.tap() : control.click();
            await expect(point(notes[0])).toBeVisible();
            await expect(clear).toHaveCount(0);
            await expect(select).toContainText(allProjects);
            await expect(select).toBeInViewport({ ratio: 0.99 });
            const size = await textbox.boundingBox();
            const projectSize = await select.boundingBox();
            expect(size.height).toBe(32);
            expect(projectSize.height).toBe(32);
            expect(size.width).toBeCloseTo(projectSize.width, 2);

            const before = requestCount();
            if (!hasTouch) {
                await select.press('Enter');
                await expect(allOption).toBeFocused();
                await page.keyboard.press('Escape');
                await expect(listbox).toBeHidden();
                await expect(select).toBeFocused();
                expect(requestCount()).toBe(before);

                await select.press('Enter');
                await expect(allOption).toBeFocused();
                await page.keyboard.press('ArrowDown');
                await expect(eastOption).toBeFocused();
                await page.keyboard.press('Enter');
            } else {
                await select.tap();
                await expect(listbox).toBeVisible();
                await eastOption.tap();
            }
            await expect(listbox).toBeHidden();
            await expect(select).toContainText(east.name);
            await expect(point(notes[1])).toBeVisible();
            await expect(point(notes[2])).toBeVisible();
            expect(requestCount()).toBe(before + 1);
            expect([...lastRead()]).toEqual([['limit', '20'], ['offset', '0'], ['project_id', east.id], ['group_by_project', '1']]);

            await page.clock.install();
            await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1_000));
            const beforeSearch = requestCount();
            await textbox.fill('精校');
            await page.clock.runFor(349);
            expect(requestCount()).toBe(beforeSearch);
            await page.clock.runFor(1);
            await expect(point(notes[2])).toHaveCount(0);
            await expect(point(notes[1])).toBeVisible();
            expect(requestCount()).toBe(beforeSearch + 1);
            expect([...lastRead()]).toEqual([['limit', '20'], ['offset', '0'], ['search', '精校'], ['project_id', east.id], ['group_by_project', '1']]);

            const beforeClear = requestCount();
            if (!hasTouch) {
                await textbox.press('Tab');
                await expect(clear).toBeFocused();
                await page.keyboard.press('Enter');
            } else await clear.tap();
            await expect(textbox).toHaveValue('');
            await expect(textbox).toBeFocused();
            await expect(clear).toHaveCount(0);
            await page.clock.runFor(349);
            expect(requestCount()).toBe(beforeClear);
            await page.clock.runFor(1);
            await expect(point(notes[2])).toBeVisible();
            expect(requestCount()).toBe(beforeClear + 1);
            expect([...lastRead()]).toEqual([['limit', '20'], ['offset', '0'], ['project_id', east.id], ['group_by_project', '1']]);
            await page.clock.resume();

            await touchOrClick(select);
            await touchOrClick(allOption);
            await expect(listbox).toBeHidden();
            await expect(point(notes[0])).toBeVisible();
            await expect(select).toContainText(allProjects);
            expect([...lastRead()]).toEqual([['limit', '20'], ['offset', '0'], ['project_id', '__none__'], ['group_by_project', '1']]);
            await expect(page).toHaveURL(url => url.hash === '#/chat?conversation=' + notes[0].id);
            expect(mockApi.writes()).toEqual([]);
        });
    });
}
