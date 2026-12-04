import { expect, label, test, visit } from './fixtures.mjs';

const book = {
    id: 'library-detail',
    host: '江南馆藏图书目录'.repeat(12),
    title: '历年地方文献与古籍目录'.repeat(10),
    protocol: '馆藏',
    port: 23,
    status: 'active',
    risk_level: 'normal',
    vulnerability_count: 2,
    source_query: '馆藏类别：地方志；版本：影印本；'.repeat(9)
};
const facts = [
    { id: 'catalog-note', summary: '这批地方志只在阅览室内提供查阅。'.repeat(13), fact_key: '未采用的目录编号' },
    { id: 'catalog-fallback', summary: '', fact_key: '补充馆藏编号' }
];
const factsPath = id => '/api/assets/' + id + '/facts';
const allowedReads = ['/api/auth/validate', '/api/notifications/summary', '/api/assets', '/api/projects',
    factsPath(book.id), factsPath('library-empty')];
test.use({ appPermissions: ['auth:self', 'asset:read'] });

async function open(page, mockApi, record, notes, width, colorScheme) {
    await page.setViewportSize({ width, height: 880 });
    await page.emulateMedia({ colorScheme });
    await page.route('**/api/**', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && allowedReads.includes(path)) return route.fallback();
        mockApi.unexpected.push(request.method() + ' ' + path);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/assets', { json: { assets: [record], total: 1 } });
    mockApi.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
    mockApi.respond('GET', factsPath(record.id), { json: { facts: notes } });
    const main = await visit(page, 'asset-library');
    const view = main.getByRole('button', { name: label('common.view', '查看'), exact: true });
    await view.press('Enter');
    const dialog = page.getByRole('dialog', { name: label('assets.detailTitle', '资产详情') });
    await expect(dialog).toBeFocused();
    await expect(dialog).toHaveCSS('width', Math.min(620, width) + 'px');
    await expect(page).toHaveURL(new RegExp('id=' + record.id + '$'));
    await expect(dialog.getByRole('button', { name: /^(编辑|删除)$/ })).toHaveCount(0);
    const value = name => dialog.getByText(name, { exact: true }).locator('..').getByRole('definition');
    return { dialog, view, value };
}

async function close(page, dialog, view, footer = false) {
    const buttons = dialog.getByRole('button', { name: label('common.close', '关闭'), exact: true });
    await expect(buttons).toHaveCount(2);
    await page.keyboard.press('Tab');
    await expect(buttons.first()).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: label('common.copy', '复制'), exact: true })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(buttons.first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await (footer ? buttons.last() : buttons.first()).press('Enter');
    await expect(dialog).toBeHidden();
    await expect(view).toBeFocused();
    await expect(page).not.toHaveURL(/[?&]id=/);
}

async function typography(node, size, lineHeight, color, weight) {
    await expect(node).toHaveCSS('font-size', size + 'px');
    await expect(node).toHaveCSS('line-height', lineHeight + 'px');
    await expect(node).toHaveCSS('color', color);
    await expect(node).toHaveCSS('font-weight', String(weight));
}

async function textLines(node) {
    return node.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return new Set(Array.from(range.getClientRects(), rect => Math.round(rect.top))).size;
    });
}

test.afterEach(({ mockApi }) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.every(r => r.method === 'GET' && allowedReads.includes(r.path))).toBe(true);
});

for (const [width, scheme, mainColor, secondaryColor] of [
    [1440, 'light', 'rgb(25, 36, 56)', 'rgb(115, 127, 147)'],
    [390, 'dark', 'rgb(232, 237, 246)', 'rgb(146, 159, 181)']
]) {
    test('read-only catalog details preserve text, wrapping and focus at ' + width, async ({ page, mockApi }) => {
        const { dialog, view, value } = await open(page, mockApi, book, facts, width, scheme);
        const title = dialog.locator('.asset-library-detail-target-main').getByText(book.host, { exact: true });
        const description = dialog.locator('.asset-library-detail-target').first().getByText('馆藏:23', { exact: true });
        const count = dialog.getByText('相关漏洞：2（正常）', { exact: true });
        const factsHeading = dialog.getByText('项目事实', { exact: true });
        const summary = dialog.getByText(facts[0].summary, { exact: true });
        const fallback = dialog.getByText(facts[1].fact_key, { exact: true });
        const source = value(label('assets.sourceQuery', '来源查询')).locator('code');
        await typography(title, 14, 20, mainColor, 600);
        await typography(description, 14, 20, secondaryColor, 400);
        await typography(count, 12, 16, secondaryColor, 400);
        await typography(factsHeading, 14, 20, mainColor, 600);
        await typography(summary, 14, 20, mainColor, 400);
        await typography(fallback, 14, 20, mainColor, 400);
        await expect(dialog.getByText(facts[0].fact_key, { exact: true })).toHaveCount(0);
        await expect(value(label('assets.title', '标题/指纹'))).toHaveText(book.title);
        await expect(source).toHaveText(book.source_query);
        await typography(source, 12, 16, secondaryColor, 400);
        await expect(source).toHaveCSS('padding', '2px 4px');
        await expect(source).toHaveCSS('border-radius', '2px');
        for (const text of [title, summary, source]) expect(await textLines(text)).toBeGreaterThan(1);
        const body = dialog.locator('.cs-fluid-drawer-body');
        expect(await body.evaluate(el => el.scrollWidth)).toBe(await body.evaluate(el => el.clientWidth));
        await summary.scrollIntoViewIfNeeded();
        await expect(summary).toBeInViewport();
        expect(mockApi.calls('GET', factsPath(book.id))).toHaveLength(1);
        await close(page, dialog, view, width === 390);
    });
}

test('empty catalog details keep each fallback and omit absent query decoration', { tag: '@mobile' }, async ({ page, mockApi }) => {
    const record = { id: 'library-empty' };
    const { dialog, view, value } = await open(page, mockApi, record, [], 390, 'light');
    const target = dialog.locator('.asset-library-detail-target');
    await expect(target.getByText('-', { exact: true })).toBeVisible();
    await expect(target.getByText('—', { exact: true })).toBeVisible();
    await expect(target.getByText('相关漏洞：0', { exact: true })).toBeVisible();
    await expect(value(label('assets.title', '标题/指纹'))).toHaveText('—');
    const source = value(label('assets.sourceQuery', '来源查询'));
    await expect(source).toHaveText('—');
    await expect(source.locator('code')).toHaveCount(0);
    const noFacts = dialog.getByText('还没有关联到这条资产的项目事实。', { exact: true });
    await typography(noFacts, 12, 16, 'rgb(115, 127, 147)', 400);
    expect(mockApi.calls('GET', factsPath(record.id))).toHaveLength(1);
    await close(page, dialog, view);
});
