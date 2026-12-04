import { readFile } from 'node:fs/promises';
import { expect, label, PROJECT, READ_PERMISSIONS, test, visit, VULNERABILITY } from './fixtures.mjs';

const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const tab = (scope, name) => scope.getByRole('tab', { name, exact: true });
const details = label('vulnerabilityPage.rowView', '详情');
const evidence = label('vulnerabilityPage.inspector_evidence', '复现与证据');
const relations = label('vulnerabilityPage.detailRelations', '关联');
const overview = label('vulnerabilityPage.inspector_overview', '概览');
const close = label('common.close', '关闭');
const member = { id: 'fixture-review-member', title: '示例关联记录', status: 'open' };
const openFinding = (main, finding) => button(main.getByRole('row').filter({ hasText: finding.title }), details);
const contextPath = id => `/api/vulnerabilities/${id}/context`;

test.describe('project fact creation', () => {
    test.use({ appPermissions: [...READ_PERMISSIONS, 'project:write'] });

    test('validates required fields, keeps the draft and sends an identical retry', async ({ page, mockApi }) => {
        const path = `/api/projects/${PROJECT.id}/facts`;
        const main = await visit(page, `projects?id=${PROJECT.id}`);
        const trigger = button(main, label('projects.addFactCta', '+ 添加事实'));
        await trigger.click();
        const drawer = page.getByRole('dialog');
        await expect(drawer).toHaveClass(/cs-fluid-drawer/);
        const save = button(drawer, label('projects.saveFact', '保存事实'));
        const key = drawer.getByPlaceholder('target/primary_domain', { exact: true });
        const summary = drawer.getByPlaceholder(/摘要：/);
        const note = drawer.getByPlaceholder(label('projects.confirmationNotePlaceholder', '说明为何把这条事实标为已确认'));
        await save.click();
        await expect(page.getByText(label('projects.factKeySummaryRequired'), { exact: true })).toBeVisible();
        expect(mockApi.writes()).toEqual([]);

        await key.fill(' fixture.catalog.review ');
        await summary.fill(' 会议资料已核对 ');
        const combos = drawer.getByRole('combobox');
        await combos.first().click();
        await page.getByRole('option').filter({ hasText: 'business（业务）' }).click();
        await expect(combos.first()).toContainText('business（业务）');
        await combos.last().click();
        await page.getByRole('option').filter({ hasText: '已确认' }).click();
        await expect(note).toBeEnabled();
        await save.click();
        await expect(page.getByText(label('projects.confirmationNoteRequired', '升级为已确认需要审核说明'), { exact: true })).toBeVisible();
        expect(mockApi.writes()).toEqual([]);

        await note.fill(' 已核对会议记录 ');
        await drawer.getByRole('checkbox').press('Space');
        await expect(drawer.getByRole('checkbox')).toBeChecked();
        mockApi.fail('POST', path, '模拟项目事实保存失败');
        await save.click();
        await expect(page.getByText('模拟项目事实保存失败', { exact: true })).toBeVisible();
        await expect(summary).toHaveValue(' 会议资料已核对 ');
        await expect(note).toHaveValue(' 已核对会议记录 ');
        await expect(drawer.getByRole('checkbox')).toBeChecked();

        let finish;
        mockApi.respond('POST', path, () => new Promise(resolve => { finish = resolve; }));
        await save.click();
        try {
            await expect.poll(() => mockApi.calls('POST', path).length).toBe(2);
            await page.mouse.click(24, 180);
            await expect(drawer).toBeVisible();
            expect(mockApi.writes()).toHaveLength(2);
        } finally {
            finish?.({ json: { id: 'fixture-created-note' } });
        }
        await expect(drawer).toBeHidden();
        const payload = {
            fact_key: 'fixture.catalog.review', category: 'business', summary: '会议资料已核对', body: '',
            confidence: 'confirmed', pinned: true, related_vulnerability_id: '', confirmation_note: '已核对会议记录', links_text: ''
        };
        const writes = mockApi.writes();
        expect(writes.map(({ method, path: url, body }) => [method, url, body])).toEqual([
            ['POST', path, payload], ['POST', path, payload]
        ]);
        await trigger.click();
        await expect(key).toHaveValue('');
        await expect(summary).toHaveValue('');
        await expect(note).toBeDisabled();
        await page.keyboard.press('Escape');
        await expect(drawer).toBeHidden();
        await expect(trigger).toBeFocused();
    });
});

test.describe('read-only finding review', () => {
    test.use({ appPermissions: READ_PERMISSIONS });

    test('retries loading, keeps review tabs, and downloads the selected mock report', async ({ page, mockApi }) => {
        const path = contextPath(VULNERABILITY.id);
        const downloadPath = `/api/vulnerabilities/${VULNERABILITY.id}/download`;
        const body = '# 示例报告\n仅用于界面验证。\n';
        mockApi.fail('GET', path, '模拟详情加载失败');
        mockApi.respond('GET', downloadPath, {
            headers: { 'content-disposition': 'attachment; filename="review-fixture.md"' },
            contentType: 'text/markdown; charset=utf-8', body
        });
        const main = await visit(page, 'vulnerabilities');
        const trigger = openFinding(main, VULNERABILITY);
        await trigger.click();
        const drawer = page.getByRole('dialog');
        await expect(drawer).toHaveClass(/cs-fluid-drawer/);
        await expect(drawer).toBeFocused();
        const error = drawer.locator('.cs-error-banner');
        await expect(error).toContainText('模拟详情加载失败');
        mockApi.restore('GET', path);
        await error.getByRole('button').click();
        await expect(drawer.getByText(VULNERABILITY.description, { exact: true })).toBeVisible();
        await tab(drawer, evidence).click();
        await expect(drawer.getByText(VULNERABILITY.evidence, { exact: true })).toBeVisible();
        await tab(drawer, relations).click();
        await expect(drawer.getByRole('tabpanel', { name: relations }).getByText(PROJECT.name, { exact: true })).toBeVisible();

        await tab(drawer, label('vulnerabilityDownload.title')).click();
        await expect(drawer.getByRole('radio', { name: /\.docx/ })).toBeChecked();
        await drawer.getByRole('radio', { name: /\.md/ }).check();
        const pendingDownload = page.waitForEvent('download');
        await button(drawer, label('vulnerabilityDownload.download')).click();
        const download = await pendingDownload;
        expect(download.suggestedFilename()).toBe('review-fixture.md');
        expect(await readFile(await download.path(), 'utf8')).toBe(body);
        expect(mockApi.calls('GET', downloadPath).map(request => request.query)).toEqual(['?format=md']);

        await page.keyboard.press('Escape');
        await expect(drawer).toBeVisible();
        await drawer.locator('.semi-sidesheet-footer, .cs-fluid-drawer-footer').getByRole('button', { name: close, exact: true }).click();
        await expect(drawer).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
    });

    test.describe('on a narrow screen', () => {
        test.use({ viewport: { width: 390, height: 760 } });

        test('switches stored records, resets the selected tab and closes by clicking the mask', async ({ page, mockApi }) => {
            mockApi.respond('GET', contextPath(VULNERABILITY.id), {
                json: { vulnerability: VULNERABILITY, history: [], assets: [], members: [member] }
            });
            mockApi.respond('GET', contextPath(member.id), {
                json: { vulnerability: { ...member, description: '第二条模拟记录的备注' } }
            });
            const main = await visit(page, 'vulnerabilities');
            await openFinding(main, VULNERABILITY).click();
            const drawer = page.getByRole('dialog');
            await expect(drawer).toHaveClass(/cs-fluid-drawer/);
            await tab(drawer, relations).click();
            await drawer.getByRole('button', { name: /示例关联记录/ }).click();
            await expect(drawer.getByText('第二条模拟记录的备注', { exact: true })).toBeVisible();
            await expect(tab(drawer, overview)).toHaveAttribute('aria-selected', 'true');
            await expect(drawer.getByText(VULNERABILITY.description, { exact: true })).toHaveCount(0);
            expect(mockApi.calls('GET', contextPath(member.id))).toHaveLength(1);
            const box = await drawer.boundingBox();
            expect(box).not.toBeNull();
            expect(box.x).toBeGreaterThanOrEqual(-1);
            expect(box.x + box.width).toBeLessThanOrEqual(391);
            // Resize to expose a mouse-accessible area of the existing mask.
            await page.setViewportSize({ width: 1100, height: 760 });
            await page.mouse.click(25, 250);
            await expect(drawer).toBeHidden();
            await expect(page).toHaveURL(/#\/vulnerabilities$/);
            expect(mockApi.writes()).toEqual([]);
        });
    });
});

test.describe('finding view with write permissions', () => {
    test.use({ appPermissions: [...READ_PERMISSIONS, 'vulnerability:write'] });

    test('keeps the existing host for record actions without activating any of them', async ({ page, mockApi }) => {
        const main = await visit(page, 'vulnerabilities');
        await openFinding(main, VULNERABILITY).click();
        const drawer = page.getByRole('dialog');
        await expect(drawer).toHaveClass(/semi-sidesheet-inner/);
        await expect(drawer.getByText(VULNERABILITY.description, { exact: true })).toBeVisible();
        const footer = drawer.locator('.semi-sidesheet-footer');
        await expect(footer.getByRole('button', { name: /编辑$/ })).toBeVisible();
        await expect(footer.getByRole('button', { name: /删除$/ })).toBeVisible();
        await expect(footer.getByRole('button', { name: /复测$/ })).toBeVisible();
        await button(footer, close).click();
        await expect(drawer).toBeHidden();
        expect(mockApi.writes()).toEqual([]);
    });
});
