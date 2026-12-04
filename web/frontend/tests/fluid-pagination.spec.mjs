import { test, expect, visit, paginationLabel } from './fixtures.mjs';

async function directory(page) {
    await visit(page, 'knowledge-management');
    await page.evaluate(async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const { mount } = await import('/static/app/tests/fixtures/fluid-pagination.jsx');
        mount(host);
    });
    return page.getByRole('region', { name: '目录分页测试' });
}

const paginationNames = [
    ['zh-CN', '上一页', '下一页', '更多页码', '第 1 页', '选择每页条数'],
    ['en-US', 'Previous', 'Next', 'More pages', 'Page 1', 'Page size selector'],
    ['ru-RU', 'Предыдущая страница', 'Следующая страница', 'Другие страницы', 'Страница 1', 'Выбор числа записей на странице'],
    ['ar-SA', 'الصفحة السابقة', 'الصفحة التالية', 'صفحات أخرى', 'الصفحة 1', 'اختيار عدد العناصر في الصفحة']
];

for (const [language, previous, next, more, current, size] of paginationNames) {
    test(`pagination controls have accessible names in ${language}`, async ({ page }) => {
        await page.addInitScript(lang => {
            const getItem = Storage.prototype.getItem;
            Storage.prototype.getItem = function (key) {
                return key === 'csai_lang' ? lang : getItem.call(this, key);
            };
        }, language);
        const scope = await directory(page);
        await expect(scope.getByRole('button', { name: previous, exact: true })).toBeDisabled({ timeout: 3500 });
        await expect(scope.getByRole('button', { name: next, exact: true })).toBeEnabled();
        await expect(scope.getByRole('button', { name: current, exact: true })).toHaveAttribute('aria-current', 'page');
        await expect(scope.getByRole('combobox', { name: size, exact: true })).toBeVisible();
        if (language === 'ar-SA') {
            await scope.getByRole('button', { name: more, exact: true }).press('Enter');
            await expect(page.getByRole('listbox', { name: more, exact: true })).toBeFocused();
            await page.keyboard.press('Escape');
        } else await expect(scope.getByRole('button', { name: more, exact: true })).toBeVisible();
        const compact = page.getByRole('navigation', { name: '紧凑分页测试', exact: true });
        await expect(compact.getByRole('button', { name: previous, exact: true })).toBeEnabled();
        await expect(compact.getByRole('button', { name: next, exact: true })).toBeEnabled();
    });
}

for (const theme of ['light', 'dark']) {
    test(theme + ': keyboard can select the last omitted page without loading every option', async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
        const scope = await directory(page);
        const more = scope.getByRole('button', { name: paginationLabel('morePages') });
        await more.press('Enter', { timeout: 3500 });
        const list = page.getByRole('listbox', { name: paginationLabel('morePages') });
        await expect(list).toBeFocused();
        await expect(list).toHaveCSS('background-color', theme === 'dark' ? 'rgb(23, 23, 23)' : 'rgb(250, 250, 250)');
        await list.press('Escape');
        await expect(more).toBeFocused();
        await more.press('Enter');
        await list.press('End');
        await expect(list.getByRole('option', { name: '9998', exact: true })).toBeVisible();
        expect(await list.getByRole('option').count()).toBeLessThan(20);
        await list.press('Enter');
        await expect(scope.getByText('目录条目 99971')).toBeVisible();
        const current = scope.getByRole('button', { name: paginationLabel('page', 9998) });
        await expect(current).toHaveAttribute('aria-current', 'page');
        await expect(current).toBeFocused();
    });
}

test('hover menu scrolls to a distant page; blur clamps jump and shrinking the size retains the record', async ({ page }) => {
    const scope = await directory(page);
    await expect(scope.getByText('总页数：10000')).toBeVisible();
    await scope.getByRole('button', { name: paginationLabel('morePages') }).hover();
    const list = page.getByRole('listbox', { name: paginationLabel('morePages') });
    await expect(list).toBeVisible();
    await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await list.getByRole('option', { name: '9998', exact: true }).click();
    await expect(scope.getByText('目录条目 99971')).toBeVisible();
    const jump = scope.getByRole('spinbutton', { name: /跳至/ });
    await jump.fill('11000');
    await jump.press('Tab');
    await expect(scope.getByRole('button', { name: paginationLabel('next') })).toBeDisabled();
    await expect(scope.getByText('目录条目 99991')).toBeVisible();
    for (const [size, expected] of [[20, '目录条目 99981'], [10, '目录条目 99981']]) {
        const select = scope.getByRole('combobox');
        await expect(select).toHaveAttribute('aria-expanded', 'false');
        await select.press('Enter');
        await page.getByRole('option', { name: '每页条数：' + size, exact: true }).click();
        await expect(scope.getByText(expected)).toBeVisible();
    }
    await expect(scope.getByRole('button', { name: paginationLabel('page', 9999) })).toHaveAttribute('aria-current', 'page');
    await jump.fill('0');
    await jump.press('Enter');
    await expect(scope.getByRole('button', { name: paginationLabel('previous') })).toBeDisabled();
});

test.describe('controlled knowledge page', () => {
    test.use({ appPermissions: ['knowledge:read'] });

    test('reads a distant catalog page and resets to the first record on resize', async ({ page, mockApi }, testInfo) => {
        const endpoint = '/api/knowledge/items';
        const total = 200000;
        const fixtureModules = [];
        page.on('request', request => {
            if (new URL(request.url()).pathname.startsWith('/static/app/tests/')) fixtureModules.push(request.url());
        });
        mockApi.respond('GET', endpoint, (_, url) => {
            const offset = Number(url.searchParams.get('offset'));
            const limit = Number(url.searchParams.get('limit'));
            const items = Array.from({ length: Math.min(limit, total - offset) }, (_, i) => ({
                id: 'book-' + (offset + i + 1), title: '馆藏书目 ' + (offset + i + 1), category: '书籍'
            }));
            return { json: { items, total } };
        });

        const main = await visit(page, 'knowledge-management');
        const table = main.getByRole('table', { name: '知识条目', exact: true });
        const book = n => table.getByRole('cell', { name: '馆藏书目 ' + n, exact: true });
        const pager = main.locator('.cs-fluid-table-pagination');
        await expect(book(1)).toBeVisible();
        await expect(pager.getByText('总知识项：200,000', { exact: true })).toBeVisible();
        await expect(pager.getByText('总页数：10000', { exact: true })).toBeVisible();
        await expect(pager.getByRole('spinbutton')).toHaveCount(0);

        const more = pager.getByRole('button', { name: paginationLabel('morePages') });
        const list = page.getByRole('listbox', { name: paginationLabel('morePages') });
        const reads = () => mockApi.calls('GET', endpoint).map(r => Object.fromEntries(new URLSearchParams(r.query)));
        const initial = reads();
        expect(initial.length).toBeGreaterThan(0);
        expect(initial.every(q => q.offset === '0' && q.limit === '20')).toBe(true);
        await more.press('Enter');
        await expect(list).toBeFocused();
        await list.press('Escape');
        await expect(list).toBeHidden();
        await expect(more).toBeFocused();
        await more.press('Enter');
        await list.press('End');
        const distant = list.getByRole('option', { name: '9998', exact: true });
        await expect(distant).toBeVisible();
        await expect(distant).toHaveAttribute('aria-selected', 'true');
        expect(await list.getByRole('option').count()).toBeLessThan(20);
        expect(reads()).toEqual(initial);
        await list.press('Enter');
        await expect(book(199941)).toBeVisible();
        await expect(book(199960)).toBeVisible();
        const current = pager.getByRole('button', { name: paginationLabel('page', 9998), exact: true });
        await expect(current).toHaveAttribute('aria-current', 'page');
        await expect(current).toBeFocused();

        const size = pager.getByRole('combobox', { name: paginationLabel('pageSize') });
        await size.press('Enter');
        await page.getByRole('option', { name: '每页条数：50', exact: true }).click();
        await expect(pager.getByRole('button', { name: paginationLabel('page', 1), exact: true })).toHaveAttribute('aria-current', 'page');
        await expect(book(1)).toBeVisible();
        await expect(book(50)).toBeVisible();
        await expect(pager.getByText('总知识项：200,000', { exact: true })).toBeVisible();
        await expect(pager.getByText('总页数：4000', { exact: true })).toBeVisible();
        await expect(pager.getByRole('spinbutton')).toHaveCount(0);
        expect(reads().slice(initial.length)).toEqual([{ limit: '20', offset: '199940' }, { limit: '50', offset: '0' }]);
        expect(fixtureModules).toEqual([]);
        expect(mockApi.writes()).toEqual([]);
        await testInfo.attach('catalog-pagination-reads', { body: JSON.stringify(reads()), contentType: 'application/json' });
    });
});
