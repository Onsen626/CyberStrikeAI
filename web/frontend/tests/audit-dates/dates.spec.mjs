import { test, expect } from '@playwright/test';

const path = '/static/app/tests/audit-dates/index.html';
const session = { token: 'audit-example', expiresAt: '2099-01-01', permissions: ['audit:read'] };
const responses = {
    '/api/auth/validate': session, '/api/audit/meta': { enabled: true },
    '/api/audit/logs': { logs: [], total: 0 }, '/api/audit/summary': { total: 0 }
};

async function open(page) {
    const queries = [], blocked = [];
    await page.addInitScript(s => localStorage.setItem('cyberstrike-auth', JSON.stringify(s)), session);
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin === 'http://127.0.0.1:5211' && route.request().method() === 'GET') {
            if (!url.pathname.startsWith('/api/')) return route.continue();
            if (Object.hasOwn(responses, url.pathname)) {
                queries.push({ path: url.pathname, params: Object.fromEntries(url.searchParams) });
                return route.fulfill({ json: responses[url.pathname] });
            }
        }
        blocked.push(route.request().method() + ' ' + url.href);
        return route.abort();
    });
    await page.goto(path);
    await expect.poll(() => queries.some(r => r.path === '/api/audit/logs')).toBeTruthy();
    return { queries, blocked };
}

async function enter(input, value) {
    await input.fill(value);
    await input.press('Enter');
    await input.press('Escape');
    await expect(input).toHaveValue(value);
}

test('retains seconds and clears either boundary independently', async ({ page }) => {
    const { queries, blocked } = await open(page);
    const start = page.getByPlaceholder('开始时间'), end = page.getByPlaceholder('结束时间');
    const apply = page.getByRole('button', { name: '筛选', exact: true });
    const latest = () => queries.filter(r => r.path === '/api/audit/logs').at(-1)?.params;
    const empty = { page: '1', page_size: '20' };
    expect(latest()).toEqual(empty);
    await expect(start).toHaveValue('');
    await expect(end).toHaveValue('');
    await enter(start, '2024-02-29 00:00:01');
    await enter(end, '2024-02-29 23:59:59');
    const filters = page.locator('.settings-audit-filters');
    for (const [index, label] of ['认证', '登录', '成功'].entries()) {
        await filters.getByRole('combobox').nth(index).click();
        await page.getByRole('listbox').getByText(label, { exact: true }).click();
        await expect(filters.getByRole('combobox').nth(index)).toContainText(label);
    }
    await page.getByPlaceholder(/消息.*资源/).fill('example');
    expect(latest()).toEqual(empty);
    await apply.click();
    const both = { ...empty, category: 'auth', action: 'login', result: 'success', q: 'example', since: '2024-02-28T16:00:01.000Z', until: '2024-02-29T15:59:59.000Z' };
    await expect.poll(latest).toEqual(both);
    for (const [field, key] of [[start, 'since'], [end, 'until']]) {
        await field.hover();
        await field.locator('..').locator('.semi-input-clearbtn').click({ timeout: 2500 });
        await expect(field).toHaveValue('');
        await apply.click();
        delete both[key];
        await expect.poll(latest).toEqual(both);
    }
    expect(blocked).toEqual([]);
});

test.describe('narrow screen in New York', () => {
    test.use({ viewport: { width: 360, height: 740 }, timezoneId: 'America/New_York' });
    test('calendar selection, keyboard entry, reset and UTC conversion', async ({ page }) => {
        await page.clock.setFixedTime(new Date('2024-03-10T17:00:00Z'));
        const { queries, blocked } = await open(page);
        const start = page.getByPlaceholder('开始时间'), end = page.getByPlaceholder('结束时间');
        for (const input of [start, end]) {
            const box = await input.boundingBox();
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(360);
        }
        await start.click();
        await page.getByRole('gridcell').filter({ hasText: /^10$/ }).click();
        await expect(start).toHaveValue(/^2024-03-10 /);
        await start.press('Escape');
        await enter(start, '2024-03-10 01:59:59');
        await enter(end, '2024-03-10 03:00:00');
        await page.getByRole('button', { name: '筛选', exact: true }).click();
        const params = () => queries.filter(r => r.path === '/api/audit/summary').at(-1)?.params;
        await expect.poll(params).toEqual({ since: '2024-03-10T06:59:59.000Z', until: '2024-03-10T07:00:00.000Z' });
        await page.getByRole('button', { name: '重置', exact: true }).press('Enter');
        await expect.poll(params).toEqual({});
        await expect(start).toHaveValue('');
        await expect(end).toHaveValue('');
        expect(blocked).toEqual([]);
    });
});

test('documents current invalid-date behavior for an empty end field', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2024-06-07T08:09:10.123Z'));
    const { queries, blocked } = await open(page);
    const end = page.getByPlaceholder('结束时间');
    await end.fill('2023-02-29 23:59:59');
    await end.press('Enter');
    await end.press('Tab');
    const logs = () => queries.filter(r => r.path === '/api/audit/logs');
    const before = logs().length;
    await page.getByRole('button', { name: '筛选', exact: true }).click();
    await expect.poll(() => logs().length).toBeGreaterThan(before);
    // Known Semi limitation: pressing Enter commits the clock time for this invalid date.
    expect(logs().at(-1).params).toEqual({ page: '1', page_size: '20', until: '2024-06-07T08:09:10.123Z' });
    expect(blocked).toEqual([]);
});
