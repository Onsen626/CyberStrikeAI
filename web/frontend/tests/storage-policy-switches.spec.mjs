import { visitSectionFixture } from './retired-section.mjs';
import { expect, label, test } from './fixtures.mjs';

const meta = '/api/storage/meta', status = '/api/storage/status';
const books = [
    { key: 'library-books', label: '馆藏书目', retention_days: 365, enabled: true },
    { key: 'library-maps', label: '馆藏地图', retention_days: 90, enabled: false }
];
const autoLabel = label('settingsStorage.autoClean');
const toggleLabel = label('settingsStorage.colEnabled');
const policy = { auto_clean: false, interval_minutes: 30, categories: books };

async function open(page, mockApi) {
    const blocked = [];
    const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', meta, status]);
    await page.route('**/api/**', route => {
        const request = route.request(), url = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(url.pathname) &&
            (![meta, status].includes(url.pathname) || !url.search)) return route.fallback();
        blocked.push(request.method() + ' ' + url.pathname + url.search);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', meta, { json: policy });
    mockApi.respond('GET', status, { json: { categories: books.map(book => ({ key: book.key, units: 3 })) } });
    const main = await visitSectionFixture(page, 'storage');
    const table = main.getByRole('table', { name: label('settingsStorage.categoriesTitle') });
    const rows = books.map(book => table.getByRole('row').filter({ hasText: book.label }).getByRole('switch'));
    const auto = main.getByRole('switch', { name: autoLabel, exact: true });
    const caption = main.getByText(autoLabel, { exact: true });
    return { auto, caption, rows, blocked };
}

async function measure({auto, caption, rows}, info) {
    const snapshot = await Promise.all([auto, ...rows].map(control => control.evaluate(node => {
        const track = node.closest('.semi-switch') ?? node;
        const knob = track.querySelector('.semi-switch-knob, .cs-record-switch-thumb');
        const { width, height } = track.getBoundingClientRect();
        return { width, height, background: getComputedStyle(track).backgroundColor,
            knobWidth: knob.getBoundingClientRect().width, knobHeight: knob.getBoundingClientRect().height };
    })));
    const labelSize = await caption.evaluate(node => {
        const r = node.getBoundingClientRect(), css = getComputedStyle(node);
        return { width: r.width, height: r.height, font: css.fontSize, line: css.lineHeight, color: css.color };
    });
    expect(snapshot.map(({width,height}) => [width,height])).toEqual([[40,24],[26,16],[26,16]]);
    expect(labelSize).toMatchObject({ height: 16, font: '12px', line: '16px' });
    await info.attach('switch-layout', { body: JSON.stringify({ snapshot, labelSize }), contentType: 'application/json' });
}

async function initial({auto, rows}) {
    for (const [i, control] of rows.entries()) await expect(control).toHaveAccessibleName(`${toggleLabel} · ${books[i].label}`);
    await expect(auto).not.toBeChecked();
    await expect(rows[0]).toBeChecked();
    await expect(rows[1]).not.toBeChecked();
}

for (const [width, colorScheme] of [[1440, 'light'], [390, 'dark']]) {
    test.describe(`${width}px ${colorScheme}`, () => {
        test.use({ viewport: {width, height:900}, colorScheme, reducedMotion:'reduce' });
        test.describe('config editor', () => {
            test.use({ appPermissions: ['auth:self', 'config:read', 'config:write', 'storage:read'] });
            test('auto and per-category changes are draft only and restore after reread', async ({ page, mockApi }, info) => {
                const ui = await open(page, mockApi), { auto, caption, rows } = ui;
                await initial(ui);
                await measure(ui, info);
                const reads = mockApi.requests.filter(r => [meta, status].includes(r.path)).length;
                // The auto-clean caption already acts as a label and activates its track.
                await caption.click();
                await expect(auto).toBeChecked();
                await auto.press('Enter');
                await expect(auto).toBeChecked();
                await auto.press('Space');
                await expect(auto).not.toBeChecked();
                await expect(auto).toBeFocused();
                await page.keyboard.press('Tab');
                await expect(page.getByRole('textbox', {name: label('settingsStorage.intervalMinutes'), exact: true})).toBeFocused();
                await rows[0].press('Enter');
                await expect(rows[0]).toBeChecked();
                await rows[0].press('Space');
                await expect(rows[0]).not.toBeChecked();
                await expect(rows[0]).toBeFocused();
                await expect(rows[1]).not.toBeChecked();
                await rows[1].click();
                await expect(rows[1]).toBeChecked();
                await auto.press('Space');
                await expect(auto).toBeChecked();
                expect(mockApi.requests.filter(r => [meta, status].includes(r.path))).toHaveLength(reads);
                await page.reload();
                await initial(ui);
                expect(ui.blocked).toEqual([]);
                expect(mockApi.writes()).toEqual([]);
            });
        });
        test.describe('read only', () => {
            test.use({ appPermissions: ['auth:self', 'config:read', 'storage:read'] });
            test('preserves checked and unchecked states without enabling focus or activation', async ({ page, mockApi }, info) => {
                const ui = await open(page, mockApi);
                await initial(ui);
                await measure(ui, info);
                for (const control of [ui.auto, ...ui.rows]) {
                    await expect(control).toBeDisabled();
                    await control.evaluate(el => { el.focus(); el.click(); });
                    await expect(control).not.toBeFocused();
                }
                await ui.caption.scrollIntoViewIfNeeded();
                const { x, y, width, height } = await ui.caption.boundingBox();
                await page.mouse.click(x + width / 2, y + height / 2);
                await initial(ui);
                expect(ui.blocked).toEqual([]);
                expect(mockApi.writes()).toEqual([]);
            });
        });
    });
}
