import { test, expect, visit, paginationLabel } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'project:read'] });
const books = Array.from({ length: 24 }, (_, i) => ({
    id: 'book-' + (i + 1), name: '图书项目 ' + (i + 1), description: i === 12 ? '地方志 atlas' : '馆藏书目',
    status: i > 21 ? 'archived' : 'active'
}));
async function open(page, mockApi, id = '') {
    mockApi.respond('GET', '/api/projects', { json: { projects: books, total: books.length } });
    mockApi.respond('GET', '/api/projects/dashboard-summary', { json: {} });
    const selected = id ? books.find(b => b.id === id) : books[0];
    for (const [suffix, json] of [['', selected], ['/stats', {}], ['/facts', []]])
        mockApi.respond('GET', '/api/projects/' + selected.id + suffix, { json });
    const main = await visit(page, 'projects' + (id ? '?id=' + id + '&tab=facts' : ''));
    const card = main.locator('.project-list-card');
    await expect(card.getByText(books[0].name, { exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp('id=' + selected.id + '(?:&|$)'));
    return { main, card, table: card.getByRole('table'), pager: card.locator('.project-list-pagination'),
        search: card.getByPlaceholder('搜索项目…'), select: card.getByRole('combobox') };
}

test.afterEach(async ({ mockApi }) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.every(entry => entry.method === 'GET')).toBe(true);
});

test('project list pages ten at a time and keeps selection and read permissions', async ({ page, mockApi }) => {
    const { main, card, table, pager, select } = await open(page, mockApi);
    await expect(table.getByRole('row')).toHaveCount(11);
    await expect(pager).toContainText('1/3');
    await expect(pager.getByRole('button', { name: paginationLabel('previous') })).toBeDisabled();
    await pager.getByRole('button', { name: paginationLabel('next') }).click();
    await expect(pager).toContainText('2/3');
    await expect(card.getByText('图书项目 11', { exact: true })).toBeVisible();
    await pager.getByRole('button', { name: paginationLabel('next') }).click();
    await expect(pager).toContainText('3/3');
    await expect(table.getByRole('row')).toHaveCount(5);
    await expect(pager.getByRole('button', { name: paginationLabel('next') })).toBeDisabled();
    await select.click();
    await page.getByRole('option').filter({ hasText: '已归档' }).click();
    await expect(table.getByRole('row')).toHaveCount(3);
    await expect(pager).toContainText('1/1');
    await expect(main.getByRole('button', { name: /新建项目/ })).toBeDisabled();
    for (const label of ['编辑', '恢复', '删除'])
        await expect(table.getByRole('row').nth(1).getByRole('button', { name: label, exact: true })).toBeDisabled();
    await expect(page).toHaveURL(/id=book-1&tab=facts/);
});

test('local search waits 250 ms; clearing restores records without changing an explicit deep link', async ({ page, mockApi }) => {
    const { card, search, pager } = await open(page, mockApi, 'book-13');
    const reads = mockApi.calls('GET', '/api/projects').length;
    await page.clock.install({ time: new Date('2026-12-04T10:00:00Z') });
    await page.clock.pauseAt(new Date('2026-12-04T10:01:00Z'));
    await pager.getByRole('button', { name: paginationLabel('next') }).click();
    await search.fill('  ATLAS  ');
    await expect(pager).toContainText('1/3');
    await page.clock.runFor(249);
    await expect(card.getByText('图书项目 1', { exact: true })).toBeVisible();
    await page.clock.runFor(1);
    await expect(pager).toContainText('1/1');
    await expect(card.getByText('图书项目 13', { exact: true })).toBeVisible();
    // The exact delay was checked above. Let later queries run on real time,
    // and require a distinct result so a stale row cannot satisfy the assertion.
    await page.clock.resume();
    for (const [query, item] of [['BOOK-12', '图书项目 12'], ['图书项目 13', '图书项目 13']]) {
        await search.fill(query);
        await expect(card.getByText(item, { exact: true })).toBeVisible();
        await expect(pager).toContainText('1/1');
    }
    await search.fill('missing');
    await expect(pager).toHaveCount(0);
    await expect(card.getByText('无匹配项目', { exact: true })).toBeVisible();
    await search.fill('');
    await expect(pager).toContainText('1/3');
    await expect(page).toHaveURL(/id=book-13&tab=facts/);
    expect(mockApi.calls('GET', '/api/projects')).toHaveLength(reads);
});

test('narrow project filters support the keyboard and restore focus after clearing', async ({ page, mockApi }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { card, search, select } = await open(page, mockApi);
    await expect(search).toHaveAttribute('data-slot', 'input');
    for (const field of [search, select]) {
        const b = await field.boundingBox();
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(390);
    }
    const inputBox = await search.boundingBox(), selectBox = await select.boundingBox();
    expect(selectBox.y).toBeGreaterThanOrEqual(inputBox.y + inputBox.height);
    expect(selectBox.width).toBe(inputBox.width);
    await search.fill('目录');
    await search.press('Tab');
    const clear = card.getByRole('button', { name: '清除搜索' });
    await expect(clear).toBeFocused();
    await clear.press('Enter');
    await expect(search).toBeFocused();
    await expect(search).toHaveValue('');
    await search.press('Tab');
    await expect(select).toBeFocused();
    await select.press('Enter');
    await expect(page.getByRole('option', { name: '进行中' })).toBeVisible();
    await expect(page.getByRole('listbox')).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await testInfo.attach('project-list-mobile', { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(select).toContainText('进行中');
});

test('compact pager has two keyboard stops, a read-only count and a bounded mobile footprint', async ({ page, mockApi }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { pager, select, table } = await open(page, mockApi);
    const previous = pager.getByRole('button', { name: paginationLabel('previous'), exact: true });
    const next = pager.getByRole('button', { name: paginationLabel('next'), exact: true });
    const count = pager.getByText('1/3', { exact: true });
    await expect(pager.getByRole('button')).toHaveCount(2);
    const getSize = () => pager.evaluate(el => {
        const b = el.firstElementChild.getBoundingClientRect();
        return { width: b.width, height: b.height, x: b.x, right: b.right };
    });
    const size = await getSize();
    await testInfo.attach('mobile-pager-size', { body: JSON.stringify(size), contentType: 'application/json' });
    expect(size.width).toBe(124);
    expect(size.height).toBe(32);
    expect(size.x).toBeGreaterThanOrEqual(0);
    expect(size.right).toBeLessThanOrEqual(390);

    // The count itself doesn't accept input, toggle a menu, or change the page.
    await page.clock.install();
    await count.hover();
    await page.clock.runFor(750);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await count.click();
    await page.keyboard.type('3');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(pager.locator('input, select, [contenteditable="true"]')).toHaveCount(0);
    await expect(count).toBeVisible();
    await testInfo.attach('mobile-pager', { body: await pager.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
    await expect(previous).toBeDisabled();
    await next.focus();
    await page.keyboard.press('ArrowRight');
    await expect(count).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(pager).toContainText('2/3');
    await expect(next).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(previous).toBeFocused();
    await page.keyboard.press('Space');
    await expect(count).toBeVisible();
    await next.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    await expect(pager).toContainText('3/3');
    await expect(next).toBeDisabled();
    await previous.click();
    await expect(pager).toContainText('2/3');

    await select.click();
    await page.getByRole('option').filter({ hasText: '已归档' }).click();
    await expect(pager).toContainText('1/1');
    await expect(previous).toBeDisabled();
    await expect(next).toBeDisabled();
    await expect(table.getByRole('row')).toHaveCount(3);
    await expect(pager.getByRole('button')).toHaveCount(2);
});

test('project-local compact pager uses two Fluid buttons', async ({ page, mockApi }) => {
    const { pager } = await open(page, mockApi);
    await expect(pager.locator('button.cs-fluid-control')).toHaveCount(2);
});
