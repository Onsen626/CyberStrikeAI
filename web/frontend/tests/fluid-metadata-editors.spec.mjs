import { expect, label, PROJECT, READ_PERMISSIONS, test, visit } from './fixtures.mjs';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const option = (scope, page, name) => scope.getByRole('option').filter({
    has: page.getByText(name, { exact: true })
});

test.describe('asset record editing', () => {
    test.use({ appPermissions: [...READ_PERMISSIONS, 'asset:write'] });

    test('asset editor keeps ordinary metadata and its dropdown choice after failed save', async ({ page, mockApi }) => {
        const asset = {
            id: 'fixture-metadata-asset', host: 'inventory.example.test', domain: 'inventory.example.test',
            department: '文档组', environment: 'testing', project_id: PROJECT.id, project_name: PROJECT.name
        };
        const path = '/api/assets/fixture-metadata-asset';
        mockApi.respond('GET', '/api/assets', { json: { assets: [asset], total: 1 } });
        mockApi.fail('PUT', path, '模拟资料保存失败');
        const main = await visit(page, 'asset-library');
        const row = main.getByRole('row').filter({ hasText: asset.host });
        const edit = button(row, label('common.edit', '编辑'));
        await edit.click();
        const drawer = page.getByRole('dialog', { name: label('assets.editAssetTitle', '编辑资产') });
        await expect(drawer).toHaveClass(/cs-fluid-drawer/);
        const department = drawer.getByRole('textbox', { name: label('assets.department', '部门'), exact: true });
        const environment = drawer.getByRole('combobox', { name: label('assets.environment', '环境'), exact: true });
        await expect(department).toHaveValue(asset.department);
        await department.fill('资料整理组');
        await environment.click();
        await option(drawer, page, '开发').click();
        await expect(environment).toContainText('开发');

        const save = button(drawer, label('common.save', '保存'));
        await save.click();
        await expect(drawer.getByText('模拟资料保存失败', { exact: true })).toBeVisible();
        await expect(department).toHaveValue('资料整理组');
        await expect(environment).toContainText('开发');

        let finish;
        mockApi.respond('PUT', path, () => new Promise(resolve => { finish = resolve; }));
        await save.click();
        try {
            await expect(save).toBeDisabled();
            await expect.poll(() => mockApi.calls('PUT', path).length).toBe(2);
            await page.mouse.click(20, 90);
            await expect(drawer).toBeVisible();
        } finally {
            finish?.({ json: { ...asset, department: '资料整理组', environment: 'development' } });
        }
        await expect(drawer).toBeHidden();
        const requests = mockApi.writes();
        expect(requests.map(request => [request.method, request.path])).toEqual([['PUT', path], ['PUT', path]]);
        expect(requests[0].body).toMatchObject({
            host: asset.host, domain: asset.domain, project_id: PROJECT.id, department: '资料整理组', environment: 'development'
        });
        expect(requests[1].body).toEqual(requests[0].body);

        await edit.click();
        await expect(drawer).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(drawer).toBeHidden();
        await expect(edit).toBeFocused();

        mockApi.respond('GET', `${path}/facts`, { json: { facts: [] } });
        await button(row, label('common.view', '查看')).click();
        const details = page.getByRole('dialog', { name: label('assets.detailTitle', '资产详情') });
        await button(details, label('common.edit', '编辑')).click();
        await expect(details).toBeHidden();
        await expect(department).toHaveValue(asset.department);
        await expect(drawer).toBeFocused();
        await button(drawer, label('common.cancel', '取消')).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(mockApi.writes()).toHaveLength(2);
    });
});

test.describe('project note editing', () => {
    test.use({ appPermissions: [...READ_PERMISSIONS, 'project:write'] });

    test('project note editor preserves validation, mask behavior and draft on a failed save', async ({ page, mockApi }) => {
        const note = {
            id: 'fixture-project-note', project_id: PROJECT.id, project_name: PROJECT.name,
            fact_key: 'fixture.document_note', category: 'note', summary: '资料整理原备注',
            body: '普通项目资料说明', confidence: 'tentative', pinned: false, incoming_links: [], outgoing_links: []
        };
        const collection = `/api/projects/${PROJECT.id}/facts`;
        const path = `${collection}/${note.id}`;
        mockApi.respond('GET', collection, (_, url) => ({
            json: url.searchParams.has('fact_key') ? note : [note]
        }));
        mockApi.fail('PUT', path, '模拟备注保存失败');
        const main = await visit(page, `projects?id=${PROJECT.id}`);
        const row = main.getByRole('row').filter({ hasText: note.summary });
        const edit = button(row, label('common.edit', '编辑'));
        await edit.click();
        const drawer = page.getByRole('dialog', { name: label('projects.editFact', '编辑事实') });
        await expect(drawer).toHaveClass(/cs-fluid-drawer/);
        const summary = drawer.getByPlaceholder(/摘要：/);
        await expect(summary).toHaveValue(note.summary);
        const category = drawer.getByRole('combobox').first();
        const original = (await category.innerText()).trim();
        expect(original).not.toBe('');
        await category.click();
        await option(drawer, page, original).click();
        await expect(category).toContainText(original);
        await page.mouse.click(20, 90);
        await expect(drawer).toBeVisible();

        const save = button(drawer, label('projects.saveChanges', '保存修改'));
        await summary.clear();
        await save.click();
        await expect(page.getByText(label('projects.factKeySummaryRequired', 'fact_key 与 summary 必填'), { exact: true })).toBeVisible();
        expect(mockApi.writes()).toEqual([]);
        await summary.fill('修改后的资料备注');
        await save.click();
        await expect(page.getByText('模拟备注保存失败', { exact: true })).toBeVisible();
        await expect(summary).toHaveValue('修改后的资料备注');

        mockApi.respond('PUT', path, { json: { ...note, summary: '修改后的资料备注' } });
        await save.click();
        await expect(drawer).toBeHidden();
        const requests = mockApi.writes();
        expect(requests.map(request => [request.method, request.path])).toEqual([['PUT', path], ['PUT', path]]);
        expect(requests[0].body).toMatchObject({
            fact_key: note.fact_key, category: note.category, summary: '修改后的资料备注', body: note.body
        });
        expect(requests[1].body).toEqual(requests[0].body);

        await edit.click();
        await expect(summary).toHaveValue(note.summary);
        await page.keyboard.press('Escape');
        await expect(drawer).toBeHidden();
        await expect(edit).toBeFocused();

        await button(row, label('projects.details', '详情')).click();
        const details = page.getByRole('dialog', { name: label('projects.factDetails', '事实详情') });
        await button(details, label('common.edit', '编辑')).click();
        await expect(details).toBeHidden();
        await expect(summary).toHaveValue(note.summary);
        await expect(drawer).toBeFocused();
        await button(drawer, label('common.cancel', '取消')).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(mockApi.writes()).toHaveLength(2);
    });
});
