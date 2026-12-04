import { visitSectionFixture } from './retired-section.mjs';
import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures.mjs';

const logs = '/api/audit/logs';
const summary = '/api/audit/summary';
const meta = '/api/audit/meta';
const message = '河岸图书馆归还登记';
const response = { json: { total: 45, logs: [{ id: 'river-library', message, actor: '馆员' }] } };
const reads = (mockApi, path) => mockApi.calls('GET', path).map(r => Object.fromEntries(new URLSearchParams(r.query)));
const last = (mockApi, path) => reads(mockApi, path).at(-1);
// Baseline boxes relative to the filter bar: left, top, width, height.
const baselineBoxes = {
    '1440 zh-CN': [[0,0,150,32],[158,0,170,32],[336,0,130,32],[474,0,240,32],[723,1,166,30],[1,41,166,30],[208,40,52,32],[268,40,52,32],[328,40,76,32]],
    '390 zh-CN': [[0,0,150,32],[0,40,170,32],[178,40,130,32],[0,80,240,32],[1,121,166,30],[1,161,166,30],[208,160,52,32],[268,160,52,32],[0,200,76,32]],
    '390 ar-SA': [[174,0,150,32],[154,40,170,32],[16,40,130,32],[84,80,240,32],[157,121,166,30],[157,161,166,30],[55,160,62,32],[236,200,88,32],[141,200,87,32]]
};
const geometry = el => {
    const r = el.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map(Math.round);
};

test.beforeEach(async ({ page, mockApi }) => {
    await page.route('**/*', r => {
        const request = r.request();
        const path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && (!path.startsWith('/api/') ||
            [logs, summary, meta, '/api/auth/validate', '/api/notifications/summary'].includes(path))) return r.fallback();
        mockApi.unexpected.push('Blocked ' + request.method() + ' ' + path);
        return r.abort();
    });
    mockApi.respond('GET', logs, response);
    mockApi.respond('GET', summary, { json: { total: 45 } });
    mockApi.respond('GET', meta, { json: { enabled: true, retention_days: 30 } });
});

test.describe('audit reader', () => {
    test.use({ appPermissions: ['audit:read', 'auth:self'] });
    for (const [width, lang, theme] of [[1440, 'zh-CN', 'light'], [390, 'zh-CN', 'dark'], [390, 'ar-SA', 'light']]) {
        test(width + ' ' + lang + ': draft, apply, page and reset with library fixtures', async ({ page, mockApi }) => {
            const messages = JSON.parse(readFileSync(new URL('../../static/i18n/' + lang + '.json', import.meta.url)));
            const t = messages.settingsAudit;
            if (lang === 'ar-SA') await page.addInitScript(() => {
                const get = Storage.prototype.getItem;
                Storage.prototype.getItem = function (key) {
                    return key === 'csai_lang' ? 'ar-SA' : get.call(this, key);
                };
            });
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme: theme });
            const main = await visitSectionFixture(page, 'audit');
            await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar-SA' ? 'rtl' : 'ltr');
            await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
            const bar = main.locator('.settings-audit-filters');
            const [category, action, result] = [0, 1, 2].map(i => bar.getByRole('combobox').nth(i));
            const input = bar.getByPlaceholder(t.filterQueryPlaceholder);
            const inputBox = bar.locator('.semi-input-wrapper__with-prefix, .audit-query-field');
            const button = name => bar.getByRole('button', { name: new RegExp(name + '$') });
            const apply = button(t.filterBtn), reset = button(t.resetBtn), refresh = button(messages.common.refresh);
            const since = bar.getByPlaceholder(t.filterSince), until = bar.getByPlaceholder(t.filterUntil);
            const table = main.getByRole('table', { name: t.title });
            await expect(table.getByText(message, { exact: true })).toBeVisible();
            const bounds = await Promise.all([category, action, result, inputBox, since, until, apply, reset, refresh].map(
                loc => loc.evaluate(geometry)
            ));
            const origin = await bar.evaluate(geometry);
            const boxes = bounds.map(([x,y,w,h]) => [x - origin[0], y - origin[1], w, h]);
            const expected = baselineBoxes[width + ' ' + lang];
            for (const [i, box] of boxes.entries()) {
                if (lang === 'ar-SA' && i >= 6) {
                    // Only the three translated buttons have intrinsic widths. Keep row, height and trailing edge.
                    expect([box[1], box[3]]).toEqual([expected[i][1], expected[i][3]]);
                    expect(Math.abs(box[2] - expected[i][2])).toBeLessThanOrEqual(3);
                    const right = box[0] + box[2];
                    if (i === 8) expect(boxes[7][0] - right).toBe(8);
                    else expect(Math.abs(right - expected[i][0] - expected[i][2])).toBeLessThanOrEqual(1);
                    continue;
                }
                expect(box.map((n, j) => Math.abs(n - expected[i][j])), JSON.stringify(boxes))
                    .toEqual([0, 0, 0, 0]);
            }
            const initialLogs = reads(mockApi, logs), initialSummary = reads(mockApi, summary);
            expect(last(mockApi, logs)).toEqual({ page: '1', page_size: '20' });
            await expect(action).toBeDisabled();
            await expect(action).toContainText(t.filterAllActions);
            const option = name => page.getByRole('option').filter({ hasText: new RegExp('^' + name + '$') });
            const choose = async (control, name) => {
                await control.click();
                await option(name).click();
                await expect(control).toHaveAttribute('aria-expanded', 'false');
            };
            await category.press('Enter');
            await expect(option(t.cat.auth)).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(category).toBeFocused();
            await expect(category).toHaveAttribute('aria-expanded', 'false');
            await choose(category, t.cat.auth);
            await expect(action).toBeEnabled();
            await choose(action, t.act.login);
            await choose(category, t.filterAllCategories);
            await expect(action).toBeDisabled();
            await expect(action).toContainText(t.filterAllActions);
            await choose(category, t.cat.auth);
            await choose(action, t.act.login);
            await choose(category, t.cat.knowledge);
            await action.press('Enter');
            await expect(option(t.act.login)).toHaveCount(0);
            await option(t.act.item_delete).click();
            await expect(action).toHaveAttribute('aria-expanded', 'false');
            await result.press('Enter');
            await expect(option(t.result.success)).toBeVisible();
            await expect(option(t.filterAll)).toBeFocused();
            await page.keyboard.press('ArrowDown');
            await expect(option(t.result.success)).toBeFocused();
            await page.keyboard.press('Enter');
            await expect(result).toHaveAttribute('aria-expanded', 'false');
            await expect(result).toContainText(t.result.success);
            await input.fill('临时草稿');
            await input.hover();
            await bar.locator('.semi-input-clearbtn, .audit-query-clear').click();
            await expect(input).toHaveValue('');
            await expect(input).not.toBeFocused();
            await input.fill('河岸图书馆');
            expect(reads(mockApi, logs)).toEqual(initialLogs);
            expect(reads(mockApi, summary)).toEqual(initialSummary);

            await apply.press('Enter');
            const filters = { category: 'knowledge', action: 'item_delete', result: 'success', q: '河岸图书馆' };
            await expect.poll(() => last(mockApi, logs)).toEqual({ ...filters, page: '1', page_size: '20' });
            await expect.poll(() => last(mockApi, summary)).toEqual(filters);
            await main.getByRole('button', { name: 'Page 2', exact: true }).click();
            await expect.poll(() => last(mockApi, logs)).toEqual({ ...filters, page: '2', page_size: '20' });
            await reset.press('Enter');
            await expect.poll(() => last(mockApi, logs)).toEqual({ page: '1', page_size: '20' });
            await expect.poll(() => last(mockApi, summary)).toEqual({});
            await expect(action).toBeDisabled();
            await expect(input).toHaveValue('');
            await expect(main.getByRole('button', { name: 'Page 1', exact: true })).toHaveAttribute('aria-current', 'page');
        });
    }

    test('a pending refresh remains focused and activates again by keyboard', async ({ page, mockApi }) => {
        const main = await visitSectionFixture(page, 'audit');
        const refresh = main.locator('.settings-audit-filters').getByRole('button', { name: /刷新$/ });
        let release;
        const pending = new Promise(resolve => { release = resolve; });
        mockApi.respond('GET', logs, async () => { await pending; return response; });
        const before = [logs, summary].map(path => reads(mockApi, path).length);
        try {
            await refresh.press('Enter');
            await expect.poll(() => [logs, summary].map(path => reads(mockApi, path).length)).toEqual(before.map(n => n + 1));
            await expect(refresh).toBeFocused();
            await expect(refresh).toBeEnabled();
            await refresh.press('Enter');
            await expect.poll(() => [logs, summary].map(path => reads(mockApi, path).length)).toEqual(before.map(n => n + 2));
        } finally {
            release();
        }
        await expect(main.getByRole('table').getByText(message)).toBeVisible();
    });
});

test.describe('without audit read permission', () => {
    test.use({ appPermissions: ['auth:self'] });
    test('does not mount controls or request audit data', async ({ page, mockApi }) => {
        const main = await visitSectionFixture(page, 'audit');
        await expect(main.getByText(/audit:read/)).toBeVisible();
        await expect(main.locator('.settings-audit-filters')).toHaveCount(0);
        for (const path of [logs, summary, meta]) expect(reads(mockApi, path)).toEqual([]);
    });
});
