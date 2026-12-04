import { visitSectionFixture } from './retired-section.mjs';
import { expect, label, test } from './fixtures.mjs';

const path = '/api/system/update';
const stamp = '2026-11-01T08:12:34Z';
const longNote = 'RareBookCatalogue'.repeat(12);
const steps = [
    { phase: 'preflight', message: '核对《河畔书目》第二版', at: stamp },
    { phase: 'fetch', message: longNote, at: '2026-11-01T08:13:45Z' },
    ...Array.from({ length: 5 }, (_, index) => ({ phase: 'protect', message: `保留馆藏附录 ${index + 1}`, at: stamp })),
    { phase: 'build', message: '书目校验停止', at: stamp },
    { phase: 'version', message: '保留原书目版本' }
];
const job = { id: 'library-ed2', state: 'failed', kind: 'apply', started: stamp, finished: stamp, steps };
const status = { installed: true, branch: 'library-editions', subject: '《河畔书目》第二版' };
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', path]);
test.use({ appPermissions: ['auth:self', 'config:read', 'update:read'], reducedMotion: 'reduce' });
const light = ['rgb(24, 23, 27)', 'rgb(89, 86, 96)', 'rgb(198, 202, 205)', 'rgb(113, 113, 122)'];
const dark = ['rgb(255, 255, 255)', 'rgb(161, 161, 170)', 'rgba(136, 141, 146, 0.4)', 'rgb(113, 113, 122)'];

test.beforeEach(async ({ page, mockApi }) => {
    await page.route('**/*', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
        mockApi.unexpected.push(`Unexpected request in history test: ${request.method()} ${pathname}`);
        return route.abort();
    });
});

function expectReadOnly(mockApi) {
    expect(mockApi.calls('GET', path).length).toBeGreaterThan(0);
    expect(mockApi.requests.every(entry => entry.method === 'GET' && allowed.has(entry.path))).toBe(true);
    expect(mockApi.writes()).toEqual([]);
}

for (const [width, lang, theme] of [[1440, 'zh-CN', 'light'], [390, 'zh-CN', 'dark'], [390, 'ar-SA', 'light']]) {
    test(`${width}px ${lang} ${theme}: reads a finished library history in order`, async ({ page, mockApi }, info) => {
        if (lang === 'ar-SA') await page.addInitScript(() => {
            const get = Storage.prototype.getItem;
            Storage.prototype.getItem = function (key) {
                return key === 'csai_lang' ? 'ar-SA' : get.call(this, key);
            };
        });
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        mockApi.respond('GET', path, { json: { status, job } });
        const main = await visitSectionFixture(page, 'update');
        const rtl = lang === 'ar-SA';
        await expect(page.locator('html')).toHaveAttribute('dir', rtl ? 'rtl' : 'ltr');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const list = main.getByRole('list', {
            name: rtl ? 'تقدّم التحديث' : label('update.jobTitle'), exact: true
        }).and(main.locator('ol.settings-update-steps'));
        const rows = list.getByRole('listitem');
        await expect(rows).toHaveCount(steps.length);
        const expected = await page.evaluate(value => new Date(value).toLocaleString('zh-CN', { hour12: false }), stamp);
        const finish = await page.evaluate(value => new Date(value).toLocaleString('zh-CN', { hour12: false }), steps[1].at);
        for (const [index, step] of steps.entries()) {
            const row = rows.nth(index);
            const message = step.message === longNote ? longNote.slice(0, 160) + '…' : step.message;
            await expect(row.getByText(label('updateUi.phases.' + step.phase), { exact: true })).toBeVisible();
            await expect(row.getByText(message, { exact: true })).toBeVisible();
            const time = row.locator('time');
            if (step.at) {
                await expect(time).toHaveText(index === 1 ? finish : expected);
                await expect(time).toHaveAttribute('datetime', step.at);
            } else await expect(time).toHaveCount(0);
        }
        await expect(list.getByText(longNote, { exact: true })).toHaveCount(0);
        await expect(list.locator('a,button,input,[tabindex]')).toHaveCount(0);
        const initialReads = mockApi.calls('GET', path).length;
        await page.evaluate(() => document.fonts.ready.then(() => true));
        const layout = await list.evaluate(el => {
            const row = el.children[0];
            const title = row.querySelector('strong');
            const meta = [...row.querySelectorAll('span, time')].find(node => node.textContent === '核对《河畔书目》第二版');
            const markerStyle = getComputedStyle(row, '::before');
            const lineStyle = getComputedStyle(row, '::after');
            const listBox = el.getBoundingClientRect();
            const titleBox = title.getBoundingClientRect();
            const props = node => {
                const s = getComputedStyle(node);
                return [s.fontSize, s.lineHeight, s.fontWeight, s.color];
            };
            const round = n => Math.round(n * 10) / 10;
            return {
                direction: getComputedStyle(el).direction,
                viewport: [el.clientWidth, el.clientHeight, el.scrollWidth, el.scrollHeight],
                titleOffset: [round(getComputedStyle(el).direction === 'rtl' ? listBox.right - titleBox.right : titleBox.left - listBox.left), round(titleBox.y - listBox.y)],
                rowHeight: round(row.getBoundingClientRect().height),
                title: props(title),
                meta: props(meta),
                dot: [markerStyle.width, markerStyle.height, markerStyle.backgroundColor, markerStyle.top, markerStyle.insetInlineStart],
                line: [lineStyle.borderInlineStartWidth, lineStyle.borderInlineStartColor, lineStyle.top, lineStyle.insetInlineStart]
            };
        });
        await info.attach('history-layout', { body: JSON.stringify(layout), contentType: 'application/json' });
        await info.attach('history', { body: await list.screenshot(), contentType: 'image/png' });
        const [titleColor, metaColor, dotColor, lineColor] = theme === 'dark' ? dark : light;
        expect(layout).toMatchObject({
            direction: rtl ? 'rtl' : 'ltr',
            rowHeight: 84,
            title: ['14px', '20px', '600', titleColor],
            meta: ['12px', '16px', '400', metaColor],
            dot: ['9px', '9px', dotColor, '5px', '0px'],
            line: ['1px', lineColor, '20px', '4px']
        });
        expect(layout.titleOffset[0]).toBe(rtl ? 29 : 33);
        expect(Math.abs(layout.titleOffset[1] - 9)).toBeLessThanOrEqual(2);
        const [clientWidth, clientHeight, scrollWidth, scrollHeight] = layout.viewport;
        expect(scrollWidth).toBe(clientWidth);
        expect(clientHeight).toBe(360);
        expect(scrollHeight).toBeGreaterThan(clientHeight);
        await list.scrollIntoViewIfNeeded();
        const focused = await list.evaluate(el => {
            const walker = document.createTreeWalker(document, NodeFilter.SHOW_ELEMENT);
            walker.currentNode = el;
            for (let node; (node = walker.previousNode());) {
                if (node.tabIndex >= 0 && node.getClientRects().length && !node.disabled) {
                    node.focus({ preventScroll: true });
                    return document.activeElement === node;
                }
            }
            return false;
        });
        expect(focused).toBe(true);
        for (let index = 0; index < 8; index++) {
            if (await list.evaluate(el => document.activeElement === el)) break;
            await page.keyboard.press('Tab');
        }
        await expect(list).toBeFocused();
        await page.keyboard.press('PageDown');
        await expect.poll(() => list.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
        await page.keyboard.press('End');
        await expect.poll(() => list.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(1);
        await page.keyboard.press('Home');
        await expect.poll(() => list.evaluate(el => el.scrollTop)).toBe(0);
        expect(mockApi.calls('GET', path)).toHaveLength(initialReads);
        expectReadOnly(mockApi);
    });
}

for (const [name, value] of [['without a record', null], ['without steps', { ...job, steps: [] }]]) {
    test(name, async ({ page, mockApi }) => {
        mockApi.respond('GET', path, { json: { status, job: value } });
        const main = await visitSectionFixture(page, 'update');
        await expect(main.getByText(label(value ? 'update.stateFailed' : 'update.noJob'), { exact: true })).toBeVisible();
        await expect(main.locator('.settings-update-steps')).toHaveCount(0);
        expectReadOnly(mockApi);
    });
}

test('the update history list takes its accessible name from the visible card title', async ({ page, mockApi }) => {
    mockApi.respond('GET', path, { json: { status, job } });
    const main = await visitSectionFixture(page, 'update');
    const titleText = label('update.jobTitle');
    const list = main.getByRole('list', { name: titleText, exact: true });
    await expect(list).toBeVisible();
    await expect(list).toHaveAttribute('aria-labelledby', /\S/);
    const labelId = await list.getAttribute('aria-labelledby');
    const title = main.getByText(titleText, { exact: true });
    await expect(title).toBeVisible();
    await expect(title).toHaveAttribute('id', labelId);
    expectReadOnly(mockApi);
});
