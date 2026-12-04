import { visitSectionFixture } from './retired-section.mjs';
import { test, expect } from './fixtures.mjs';

const path = '/api/conversations';
const books = ['春季书目','冬季书目'].map((title, i) => ({ title, id: 'book-' + i, updatedAt: '2025-04-01T12:00:00Z' }));
const picker = main => main.getByRole('combobox', { name: '搜索并选择会话' });
const queries = api => api.calls('GET',path).map(r => Object.fromEntries(new URLSearchParams(r.query)));
test.beforeEach(async ({ page, mockApi }) => {
    await page.route('**/*', r => {
        if (r.request().method() === 'GET') return r.fallback();
        mockApi.unexpected.push(r.request().method());
        return r.abort();
    });
    mockApi.respond('GET',path, (_,url) => ({ json: { conversations: url.searchParams.get('search') === '缺书' ? [] : url.searchParams.get('search') === '冬藏' ? books.slice(1) : books } }));
    mockApi.respond('GET', path + '/book-1/token-usage', { json: { summary: { totalTokens: 42 } } });
});
test.afterEach(async ({ mockApi }) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.filter(r => r.path.startsWith(path + '/') && !r.path.endsWith('/token-usage'))).toEqual([]);
});

test.describe('reading records', () => {
    test.use({ appPermissions: ['chat:read'] });
    test('mobile search shows only the latest remote matches and cancels a pending query on dismissal', async ({ page, mockApi }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        let release;
        const pending = new Promise(resolve => { release = resolve; });
        mockApi.respond('GET', path, async (_, url) => {
            if (url.searchParams.has('search')) await pending;
            return { json: { conversations: url.searchParams.has('search') ? books.slice(1) : books } };
        });
        const field = picker(await visitSectionFixture(page, 'token-usage'));
        await field.click();
        await expect(page.getByRole('option')).toHaveCount(2);
        await page.keyboard.insertText('馆藏');
        await expect.poll(() => queries(mockApi).at(-1)).toEqual({ search: '馆藏', limit: '50' });
        await expect(page.getByRole('option')).toHaveCount(0);
        release();
        await expect(page.getByRole('option')).toHaveCount(1);
        await expect(page.getByRole('option')).toContainText('冬季书目');
        await page.keyboard.insertText('目录');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(350);
        expect(queries(mockApi)).toEqual([{ limit: '50' }, { search: '馆藏', limit: '50' }]);
    });
    test('first result focus, arrows, empty results and dismissal', async ({ page, mockApi }) => {
        const main = await visitSectionFixture(page, 'token-usage');
        const field = picker(main);
        await field.focus();
        await field.press('ArrowDown');
        await expect(page.getByRole('option')).toHaveCount(2);
        const active = () => field.evaluate(el => document.getElementById(el.getAttribute('aria-activedescendant'))?.textContent);
        await expect.poll(active).toContain('春季书目');
        await page.keyboard.press('ArrowDown');
        await expect.poll(active).toContain('冬季书目');
        await page.keyboard.press('ArrowUp');
        await expect.poll(active).toContain('春季书目');
        await page.keyboard.insertText('缺书');
        await expect(page.getByText('暂无数据', { exact: true })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(field).toBeFocused();
        await expect(field).toHaveAttribute('aria-expanded','false');
        expect(mockApi.calls('GET', path + '/book-1/token-usage')).toEqual([]);
    });
    for (const theme of ['light','dark']) test(theme + ' remote keyboard selection and clearing', async ({ page, mockApi }) => {
        await page.emulateMedia({ colorScheme: theme });
        const main = await visitSectionFixture(page, 'token-usage');
        const field = picker(main);
        await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
        await field.focus();
        expect(queries(mockApi)).toEqual([]);
        await field.press('Enter');
        await expect(page.getByRole('option')).toHaveCount(2);
        expect(queries(mockApi)).toEqual([{ limit: '50' }]);
        await page.keyboard.insertText(' 冬');
        await page.keyboard.insertText('藏 ');
        await expect(page.getByRole('option')).toHaveCount(1);
        expect(queries(mockApi)).toEqual([{ limit: '50' }, { search: '冬藏', limit: '50' }]);
        await expect(page.getByRole('option')).toContainText('冬季书目');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(field).toHaveAttribute('aria-expanded','false');
        await expect(main.locator('.cs-stat-value').first()).toHaveText('42');
        await expect.poll(() => field.evaluate(el => el.value ?? el.textContent)).toContain('冬季书目');
        // Reopen after the closed picker has finished clearing its debounced query.
        await page.waitForTimeout(350);
        await field.click();
        await expect(page.getByRole('option',{ name: /冬季书目/ })).toHaveAttribute('aria-selected','true');
        await page.keyboard.press('Escape');
        await expect(field).toHaveAttribute('aria-expanded','false');
        await field.hover();
        await main.locator('.settings-token-conversation').locator('.semi-select-clear, [aria-label="清除选择"]').click();
        await expect(main.locator('.cs-stat-grid')).toHaveCount(0);
        expect(queries(mockApi)).toEqual([{ limit: '50' }, { search: '冬藏', limit: '50' }, { limit: '50' }]);
        expect(mockApi.calls('GET', '/api/usage/tokens')).toEqual([]);
    });
});

test.describe('without conversation access', () => {
    test.use({ appPermissions: ['dashboard:read'] });
    test('no picker or candidate request', async ({ page, mockApi }) => {
        const main = await visitSectionFixture(page, 'token-usage');
        await expect(main.locator('.cs-stat-grid')).toBeVisible();
        await expect(picker(main)).toHaveCount(0);
        expect(queries(mockApi)).toEqual([]);
    });
});
