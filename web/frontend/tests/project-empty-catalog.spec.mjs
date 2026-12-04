import { expect, test, visit } from './fixtures.mjs';

for (const [name, width, writable] of [
    ['desktop writable', 1280, true], ['mobile writable', 390, true],
    ['desktop read only', 1280, false], ['mobile read only', 390, false]
]) {
    test.describe(name, () => {
        test.use({ viewport: { width, height: 844 },
            appPermissions: ['auth:self', 'project:read', ...(writable ? ['project:write'] : [])] });

        test('empty book catalog offers creation according to permission', async ({ page, mockApi }, testInfo) => {
            mockApi.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
            mockApi.respond('GET', '/api/projects/dashboard-summary', { json: {} });
            const main = await visit(page, 'projects');
            const state = main.locator('.project-empty-state');
            const title = state.getByRole('heading', { level: 6, name: '暂无项目，点击下方「新建项目」' });
            const description = state.getByText(/^项目用于跨对话共享/);
            const create = state.getByRole('button', { name: '创建第一个项目', exact: true });
            await expect(title).toBeVisible();
            await expect(description).toBeVisible();
            await expect(create).toBeEnabled({ enabled: writable });
            await expect(main.getByText('当前账号仅有只读权限，无法创建或修改项目', { exact: true })).toHaveCount(writable ? 0 : 1);

            const box = await state.boundingBox();
            const geometry = {};
            for (const [k, el] of [['title', title], ['description', description], ['create', create]]) {
                const b = await el.boundingBox();
                geometry[k] = [b.x - box.x, b.y - box.y, b.width, b.height];
                expect(b.x).toBeGreaterThanOrEqual(box.x);
                expect(b.x + b.width).toBeLessThanOrEqual(Math.min(box.x + box.width, width) + 1);
            }
            await testInfo.attach('empty-catalog-layout', { body: JSON.stringify({ box, geometry }), contentType: 'application/json' });
            expect(geometry.title[1]).toBe(56);
            expect(geometry.title[3]).toBe(22);
            expect(geometry.description[1]).toBe(94);
            expect(geometry.description[3]).toBe(width === 390 ? 60 : 20);
            expect(geometry.create).toEqual([geometry.description[0], 118 + geometry.description[3], 122, 32]);
            expect(box.height).toBe(geometry.create[1] + 64);
            if (writable) {
                await create.press('Enter');
                const dialog = page.getByRole('dialog', { name: '新建项目' });
                await expect(dialog).toBeVisible();
                await dialog.getByLabel(/项目名称/).fill('河岸图书目录');
                await dialog.getByRole('button', { name: '取消' }).press('Enter');
                await expect(dialog).toBeHidden();
                await expect(create).toBeFocused();
            } else {
                await expect(main.getByText('当前账号仅有只读权限，无法创建或修改项目', { exact: true })).toBeVisible();
                await create.scrollIntoViewIfNeeded();
                const b = await create.boundingBox();
                await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
                await expect(page.getByRole('dialog')).toHaveCount(0);
                await expect(create).not.toBeFocused();
            }
            expect(new URL(page.url()).searchParams.has('id')).toBe(false);
            expect([...new Set(mockApi.requests.filter(r => r.path.startsWith('/api/projects')).map(r => r.path))].sort())
                .toEqual(['/api/projects', '/api/projects/dashboard-summary']);
            expect(mockApi.requests.every(r => r.method === 'GET')).toBe(true);
            expect(mockApi.writes()).toEqual([]);
            await expect(create).toHaveClass(/cs-fluid-control/);
        });
    });
}
