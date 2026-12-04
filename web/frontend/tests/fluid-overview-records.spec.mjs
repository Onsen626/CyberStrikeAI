import { expect, label, PROJECT, READ_PERMISSIONS, test, visit, paginationLabel } from './fixtures.mjs';

test.use({ appPermissions: READ_PERMISSIONS });

test('dashboard metric rows fit mobile width and keyboard opens the existing usage page', async ({ page, mockApi }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const main = await visit(page, 'dashboard');
    const cards = main.locator('.cs-stat-grid .cs-stat-card');
    await expect(cards).toHaveCount(5);
    await expect(main.locator('.cs-stat-grid > .cs-stat-card[data-slot="card"]')).toHaveCount(5);
    const usage = main.getByRole('button', { name: label('dashboard.tokenUsage', 'Token 用量（7 天）'), exact: true });
    await expect(usage.locator('.cs-stat-value')).toHaveText('1,200');
    const [first, second, last] = await Promise.all([
        cards.nth(0).boundingBox(), cards.nth(1).boundingBox(), cards.nth(4).boundingBox()
    ]);
    expect(second.x).toBeGreaterThan(first.x);
    expect(last.y).toBeGreaterThan(first.y);
    expect(last.width).toBeGreaterThan(first.width * 1.8);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
    await usage.focus();
    await expect(usage).toBeFocused();
    await usage.press('Enter');
    await expect(page).toHaveURL(/#\/settings\?section=token-usage$/);
    expect(mockApi.writes()).toEqual([]);
});

test('asset labels retain status, risk, service and overflow text', async ({ page, mockApi }) => {
    const asset = {
        id: 'fixture-display-asset', host: 'inventory.example.test',
        risk_level: 'high', status: 'inactive', protocol: 'https', port: 443,
        tags: Array.from({ length: 7 }, (_, i) => `资料类别 ${i + 1}`)
    };
    mockApi.respond('GET', '/api/assets', { json: { assets: [asset], total: 1 } });
    mockApi.respond('GET', '/api/assets/fixture-display-asset/facts', { json: { facts: [] } });
    await page.emulateMedia({ colorScheme: 'light' });
    const main = await visit(page, 'asset-library');
    const row = main.getByRole('row').filter({ hasText: asset.host });
    const risk = row.locator('.asset-display-badge').filter({ hasText: /^高危$/ });
    await expect(risk).toBeVisible();
    await expect(risk).toHaveCSS('height', '20px');
    await expect(risk).toHaveCSS('color', 'rgb(23, 23, 23)');
    await expect(row.locator('.asset-display-badge').filter({ hasText: /^https$/ })).toBeVisible();
    const lightFill = await risk.evaluate(node => getComputedStyle(node).backgroundColor);
    expect(lightFill).not.toBe('rgba(0, 0, 0, 0)');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => risk.evaluate(node => getComputedStyle(node).backgroundColor)).not.toBe(lightFill);
    await expect(risk).toHaveCSS('color', 'rgb(245, 245, 245)');
    await expect(row.getByText(':443', { exact: true })).toBeVisible();
    const view = row.getByRole('button', { name: label('common.view', '查看'), exact: true });
    await view.press('Enter');
    const drawer = page.getByRole('dialog', { name: label('assets.detailTitle', '资产详情') });
    await expect(drawer).toHaveCSS('background-color', 'rgb(29, 29, 29)');
    await expect(drawer.locator('.asset-display-badge').filter({ hasText: /^停用$/ }).first()).toBeVisible();
    await expect(drawer.getByText('资料类别 6', { exact: true })).toBeVisible();
    await expect(drawer.getByText('+1', { exact: true })).toBeVisible();
    await expect(drawer.getByText('资料类别 7', { exact: true })).toHaveCount(0);
    await drawer.locator('.cs-fluid-drawer-footer').getByRole('button', { name: label('common.close', '关闭'), exact: true }).click();
    await expect(view).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});

test('severity metric toggles its existing filter and exposes both pressed states', async ({ page, mockApi }) => {
    const main = await visit(page, 'vulnerabilities');
    const card = main.locator('.cs-stat-grid .cs-stat-card[data-severity="high"]');
    const trigger = main.getByRole('button', { name: label('dashboard.severityHigh', '高危'), exact: true });
    await expect(card).toHaveAttribute('data-slot', 'card');
    await expect(trigger).toHaveClass(/cs-fluid-control/);
    await expect(trigger).toHaveAttribute('aria-pressed', 'false');
    await expect(card).toHaveCSS('border-inline-start-width', '4px');
    await trigger.focus();
    await trigger.press('Space');
    await expect(trigger).toHaveAttribute('aria-pressed', 'true');
    await expect(trigger).toBeFocused();
    await expect(page).toHaveURL(/[#/]vulnerabilities\?severity=high$/);
    await expect.poll(() => mockApi.calls('GET', '/api/vulnerabilities').some(call =>
        new URLSearchParams(call.query).get('severity') === 'high'
    )).toBe(true);
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-pressed', 'false');
    await expect(page).toHaveURL(/#\/vulnerabilities$/);
    expect(mockApi.writes()).toEqual([]);
});

test('project notes page locally and open a record without writing', async ({ page, mockApi }) => {
    const notes = Array.from({ length: 23 }, (_, idx) => ({
        id: `fixture-note-${idx + 1}`,
        project_id: PROJECT.id,
        fact_key: `fixture.document_${idx + 1}`,
        category: 'note',
        confidence: 'tentative',
        summary: `普通资料备注 ${idx + 1}`,
        body: `资料说明 ${idx + 1}`
    }));
    const path = `/api/projects/${PROJECT.id}/facts`;
    mockApi.respond('GET', path, (_, url) => {
        const key = url.searchParams.get('fact_key');
        return { json: key ? notes.find(note => note.fact_key === key) : notes };
    });
    const main = await visit(page, `projects?id=${PROJECT.id}`);
    const table = main.getByRole('table', { name: label('projects.tabFacts', '事实黑板'), exact: true });
    const first = table.getByRole('button', { name: notes[0].summary, exact: true });
    await expect(first).toBeVisible();
    const before = mockApi.calls('GET', path).length;
    const pager = main.getByRole('button', { name: paginationLabel('page', 2), exact: true });
    await pager.click();
    const next = table.getByRole('button', { name: notes[20].summary, exact: true });
    await expect(next).toBeVisible();
    await expect(first).toHaveCount(0);
    expect(mockApi.calls('GET', path)).toHaveLength(before);
    await next.press('Enter');
    const detail = page.getByRole('dialog', { name: label('projects.factDetails', '事实详情') });
    await expect(detail.getByText(notes[20].body, { exact: true })).toBeVisible();
    await detail.locator('.cs-fluid-drawer-footer').getByRole('button', {
        name: label('common.close', '关闭'), exact: true
    }).click();
    await expect(detail).toBeHidden();
    await expect(next).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});
