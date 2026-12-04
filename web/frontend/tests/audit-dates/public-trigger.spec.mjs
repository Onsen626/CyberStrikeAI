import { test, expect } from '@playwright/test';

const paths = {
    original: '/static/app/tests/audit-dates/index.html',
    candidate: '/static/app/tests/audit-dates/public-trigger.html'
};
const activeOrigin = () => new URL(test.info().project.use.baseURL).origin;
const session = { token: 'mock-library-audit', expiresAt: '2099-01-01', permissions: ['audit:read'] };
const responses = {
    '/api/auth/validate': session,
    '/api/audit/meta': { enabled: true },
    '/api/audit/summary': { total: 1 },
    '/api/audit/logs': { logs: [{ id: 'library-1', message: '河畔馆藏目录校订记录', result: 'success' }], total: 1 }
};
const clock = '2024-06-07T08:09:10.123Z';
const empty = { page: '1', page_size: '20' };

async function open(page, mode = 'candidate') {
    const queries = [], blocked = [], errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.clock.setFixedTime(new Date(clock));
    await page.addInitScript(s => localStorage.setItem('cyberstrike-auth', JSON.stringify(s)), session);
    await page.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url());
        if (url.origin === activeOrigin() && request.method() === 'GET') {
            if (!url.pathname.startsWith('/api/')) return route.continue();
            if (Object.hasOwn(responses, url.pathname)) {
                queries.push({ path: url.pathname, params: Object.fromEntries(url.searchParams) });
                return route.fulfill({ json: responses[url.pathname] });
            }
        }
        blocked.push(request.method() + ' ' + url.href);
        return route.abort();
    });
    await page.goto(paths[mode]);
    const logs = () => queries.filter(entry => entry.path === '/api/audit/logs').map(entry => entry.params);
    if (mode === 'original') await expect.poll(() => logs().length).toBeGreaterThan(0);
    await expect(page.getByPlaceholder('开始时间')).toBeVisible();
    return { logs, queries, blocked, errors };
}

async function record(info, evidence, extra = {}) {
    const { queries, blocked, errors } = evidence;
    await info.attach('library-date-observations', { body: JSON.stringify({ ...extra, queries, blocked, errors }), contentType: 'application/json' });
    expect(blocked).toEqual([]);
    expect(errors).toEqual([]);
}

for (const [key, placeholder] of [['since', '开始时间'], ['until', '结束时间']]) {
    test(`public trigger: ${key} retains a single year step and the seconds panel`, async ({ page }, info) => {
        const evidence = await open(page);
        const field = page.getByPlaceholder(placeholder);
        await field.fill('2024-06-15 03:12:34');
        await page.keyboard.press('Enter');
        await expect(field).toHaveValue('2024-06-15 03:12:34');
        await field.click();
        await page.getByRole('button', { name: 'Previous year', exact: true }).click();
        await page.getByRole('gridcell').filter({ hasText: /^15$/ }).click();
        await expect(field).toHaveValue('2023-06-15 03:12:34');
        await page.getByRole('button', { name: 'Switch to time panel', exact: true }).click();
        const columns = page.getByRole('listbox');
        await expect(columns).toHaveCount(3);
        await columns.nth(2).getByRole('option', { name: '59', exact: true }).click();
        await expect(field).toHaveValue('2023-06-15 03:12:59');
        expect(evidence.logs()).toEqual([]);
        await page.getByRole('button', { name: '筛选', exact: true }).press('Enter');
        await expect.poll(evidence.logs).toEqual([{ ...empty, [key]: '2023-06-14T19:12:59.000Z' }]);
        await record(info, evidence, { shown: await field.inputValue(), timeColumns: 3 });
    });

    test(`public trigger: invalid leap day in an empty ${key} keeps the original fallback`, async ({ page }, info) => {
        const evidence = await open(page);
        const field = page.getByPlaceholder(placeholder);
        await field.fill('2023-02-29 23:59:59');
        await page.keyboard.press('Enter');
        await page.keyboard.press('Tab');
        await expect(field).toHaveValue('2024-06-07 16:09:10');
        expect(evidence.logs()).toEqual([]);
        await page.getByRole('button', { name: '筛选', exact: true }).press('Enter');
        await expect.poll(evidence.logs).toEqual([{ ...empty, [key]: clock }]);
        await record(info, evidence, { entered: '2023-02-29 23:59:59', shown: await field.inputValue() });
    });
}

for (const mode of Object.keys(paths)) {
    test(`narrow keyboard ${mode}: tab through both fields and submit only on Apply`, async ({ page }, info) => {
        await page.setViewportSize({ width: 360, height: 740 });
        const evidence = await open(page, mode);
        const start = page.getByPlaceholder('开始时间'), end = page.getByPlaceholder('结束时间');
        const apply = page.getByRole('button', { name: '筛选', exact: true });
        const search = page.getByPlaceholder(mode === 'original' ? /消息.*资源/ : '书目搜索');
        const before = evidence.logs();
        const tabOrder = [];
        async function tabTo(target, key = 'Tab') {
            for (let i = 0; i < 4; i++) {
                await page.keyboard.press(key);
                tabOrder.push(await page.evaluate(() => {
                    const el = document.activeElement;
                    return el.getAttribute('placeholder') || el.getAttribute('aria-label') || el.textContent.trim();
                }));
                if (await target.evaluate(el => el === document.activeElement)) return;
            }
            throw Error(`Tab stopped at ${JSON.stringify(tabOrder)}`);
        }
        for (const input of [start, end]) {
            const bounds = await input.boundingBox();
            expect(bounds.x).toBeGreaterThanOrEqual(0);
            expect(bounds.x + bounds.width).toBeLessThanOrEqual(360);
        }
        await search.focus();
        await tabTo(start);
        await page.keyboard.insertText('2024-02-29 00:00:01');
        await page.keyboard.press('Enter');
        await tabTo(end);
        await page.keyboard.insertText('2024-02-29 23:59:59');
        await page.keyboard.press('Enter');
        await tabTo(apply);
        expect(evidence.logs()).toEqual(before);
        await page.keyboard.press('Enter');
        await expect.poll(evidence.logs).toEqual([...before, { ...empty, since: '2024-02-28T16:00:01.000Z', until: '2024-02-29T15:59:59.000Z' }]);
        await expect(apply).toBeFocused();
        await tabTo(end, 'Shift+Tab');
        expect(tabOrder).toEqual(['Choose date', '开始时间', 'Choose date', '结束时间', '筛选', '结束时间']);
        // A custom trigger does not inherit the built-in field's clear button.
        await end.hover();
        const clear = end.locator('..').locator('.semi-input-clearbtn');
        if (mode === 'original') await expect(clear).toBeVisible();
        else await expect(clear).toHaveCount(0);
        await record(info, evidence, { tabOrder, hasClearButton: await clear.isVisible() });
    });
}
