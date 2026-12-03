import { readFile } from 'node:fs/promises';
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

const calendarLabels = {
    'zh-CN': ['日', '2024年6月'], 'en-US': ['Sun', 'June 2024'],
    'ru-RU': ['Вс', 'июнь 2024'], 'ar-SA': ['أحد', 'يونيو 2024']
};
for (const lang of Object.keys(calendarLabels)) {
    test(`date and time panels: ${lang}`, async ({ page }) => {
        const labels = JSON.parse(await readFile(
            new URL(`../../../static/i18n/${lang}.json`, import.meta.url))).settingsAudit;
        await page.clock.setFixedTime(new Date('2024-06-07T08:09:10Z'));
        await page.addInitScript(lang => localStorage.setItem('csai_lang', lang), lang);
        const { queries, blocked } = await open(page);
        await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar-SA' ? 'rtl' : 'ltr');
        const input = page.getByPlaceholder(labels.filterSince, { exact: true });
        await expect(page.getByPlaceholder(labels.filterUntil, { exact: true })).toHaveValue('');
        await input.focus();
        await input.press('Enter');
        await expect(page.getByRole('grid')).toHaveCount(0);
        await input.click();
        const day = page.getByRole('gridcell').filter({ hasText: /^15$/ });
        await expect(day).toBeVisible();
        await expect(page.getByRole('grid').getByRole('columnheader').first()).toHaveText(calendarLabels[lang][0]);
        await day.focus();
        const beforeKeys = await input.inputValue();
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
        // Semi day cells allow focus but these keys do not select the 15th or 16th.
        await expect(input).toHaveValue(beforeKeys);
        await day.click();
        await expect(input).toHaveValue(/^2024-06-15 /);
        const switchTime = page.getByRole('button', { name: 'Switch to time panel' });
        expect(await switchTime.evaluate(el => { el.focus(); return document.activeElement === el; })).toBe(false);
        await switchTime.click();
        const columns = page.getByRole('listbox');
        await expect(columns).toHaveCount(3);
        for (const [index, value] of ['03', '12', '34'].entries()) {
            const option = columns.nth(index).getByRole('option', { name: value, exact: true });
            await expect(option).toBeVisible();
            // Check whether this option can receive keyboard focus without a pointer.
            expect(await option.evaluate(el => { el.focus(); return document.activeElement === el; })).toBe(false);
            await option.click();
        }
        await expect(input).toHaveValue('2024-06-15 03:12:34');
        await enter(input, '2024-06-16 04:23:45');
        await page.getByRole('button', { name: labels.filterBtn, exact: true }).click();
        await expect.poll(() => queries.filter(r => r.path === '/api/audit/logs').at(-1)?.params.since)
            .toBe('2024-06-15T20:23:45.000Z');
        expect(blocked).toEqual([]);
    });
}

test.describe('official Input + Calendar', () => {
    test.skip(!process.env.FLUID_REFERENCE || !process.env.FLUID_CALENDAR_JSON, 'Requires local reference and pinned calendar registry');
    let bundle;
    test.beforeAll(async () => {
        const { buildProbe } = await import('./composition-probe.mjs');
        bundle = await buildProbe(process.env.FLUID_REFERENCE, process.env.FLUID_CALENDAR_JSON);
    });
    for (const lang of Object.keys(calendarLabels)) {
        test(`keyboard calendar and time affordances: ${lang}`, async ({ page }) => {
            const dir = lang === 'ar-SA' ? 'rtl' : 'ltr';
            const origin = 'http://127.0.0.1:5211';
            const blocked = [];
            await page.route('**/*', route => {
                const req = route.request();
                if (req.method() === 'GET' && req.url() === origin + '/candidate')
                    return route.fulfill({ contentType: 'text/html', body: `<!doctype html><html lang="${lang}" dir="${dir}"><meta charset="utf-8"><main id="root"></main><script src="/candidate.js"></script></html>` });
                if (req.method() === 'GET' && req.url() === origin + '/candidate.js')
                    return route.fulfill({ contentType: 'text/javascript', body: bundle });
                blocked.push(req.url());
                return route.abort();
            });
            await page.goto(origin + '/candidate');
            const input = page.getByRole('textbox');
            await input.fill('2024-06-15 23:59:58');
            await expect(input).toHaveValue('2024-06-15 23:59:58');
            const day = page.locator('[data-day="2024-06-15"] button');
            await expect(page.locator('[data-slot="calendar-caption"]')).toHaveText(calendarLabels[lang][1]);
            await day.focus();
            await page.keyboard.press(dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
            await page.keyboard.press('Enter');
            await expect(input).toHaveValue('2024-06-16 23:59:58');
            await expect(page.getByRole('listbox')).toHaveCount(0);
            await expect(page.getByRole('button', { name: 'Switch to time panel' })).toHaveCount(0);
            await input.focus();
            await input.press('ControlOrMeta+a');
            await input.press('Backspace');
            await expect(input).toHaveValue('');
            expect(blocked).toEqual([]);
        });
    }
});
