import { visitSectionFixture } from './retired-section.mjs';
import { expect, label, test } from './fixtures.mjs';

const meta = '/api/storage/meta', status = '/api/storage/status';
const catalog = '书目归档';
const policy = {
    interval_minutes: 30, orphan_grace_days: 0, active_grace_hours: 24,
    categories: [{ key: 'library-books', label: catalog, retention_days: 365 }]
};
const names = ['intervalMinutes', 'orphanGraceDays', 'activeGraceHours'].map(k => label('settingsStorage.' + k));
const policyHint = label('settingsStorage.policyHint');
const storageReads = [meta, status];

async function open(page, mockApi) {
    const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', ...storageReads]);
    const blocked = [];
    await page.route('**/api/**', route => {
        const req = route.request(), url = new URL(req.url());
        if (req.method() === 'GET' && allowed.has(url.pathname) && (!storageReads.includes(url.pathname) || !url.search)) {
            return route.fallback();
        }
        blocked.push(req.method() + ' ' + url.pathname + url.search);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', meta, { json: policy });
    mockApi.respond('GET', status, { json: { categories: [{ key: 'library-books', units: 12 }] } });
    const main = await visitSectionFixture(page, 'storage');
    const table = main.getByRole('table', { name: label('settingsStorage.categoriesTitle') });
    const fields = [...names.map(name => main.getByRole('textbox', { name, exact: true })),
        table.getByRole('row').filter({ hasText: catalog }).getByRole('textbox')];
    return { fields, main, blocked };
}

async function assertInitial(fields) {
    for (const [i, value] of ['30', '0', '24', '365'].entries()) await expect(fields[i]).toHaveValue(value);
}

async function assertDescriptions(fields) {
    await expect(fields[3]).toHaveAccessibleName(`${label('settingsStorage.colRetention')} · ${catalog}`);
    await expect(fields[0]).toHaveAccessibleDescription('');
    for (const input of fields.slice(1)) await expect(input).toHaveAccessibleDescription(policyHint);
}

async function measure(fields, hint, info) {
    const inputs = await Promise.all(fields.map(input => input.evaluate(el => {
        const { width, height } = (el.closest('.semi-input-wrapper') ?? el).getBoundingClientRect();
        const css = getComputedStyle(el);
        return { width, height, font: css.fontSize };
    })));
    const caption = await hint.evaluate(el => {
        const { width, height } = el.getBoundingClientRect(), css = getComputedStyle(el);
        return { width, height, font: css.fontSize, line: css.lineHeight, color: css.color };
    });
    expect(inputs.slice(0, 3).map(item => item.width)).toEqual(Array(3).fill(inputs[0].width));
    expect(inputs[3].width).toBe(96);
    for (const item of inputs) expect(item).toMatchObject({ height: 32, font: '14px' });
    expect(caption).toMatchObject({ font: '12px', line: '19.2px' });
    await info.attach('number-layout', { body: JSON.stringify({ inputs, caption }), contentType: 'application/json' });
}

for (const [width, colorScheme] of [[1440, 'light'], [390, 'dark']]) {
    test.describe(`book archive policy at ${width}px`, () => {
        test.use({ viewport: { width, height: 900 }, colorScheme });
        test.describe('local draft', () => {
            test.use({ appPermissions: ['auth:self', 'config:read', 'config:write', 'storage:read'] });
            test('preserves the text editor parser and discards changes on reread', async ({ page, mockApi }, info) => {
                const { fields, main, blocked } = await open(page, mockApi);
                await assertInitial(fields);
                const hint = main.getByText(policyHint, { exact: true });
                await expect(hint).toBeVisible();
                await assertDescriptions(fields);
                await measure(fields, hint, info);
                for (const [index, input] of fields.entries()) {
                    await expect(input).toBeEnabled();
                    await expect(input).toHaveAttribute('type', 'text');
                    await input.fill('0');
                    await expect(input).toHaveValue('0');
                    await input.fill('12.9');
                    await expect(input).toHaveValue('12');
                    await input.fill(' 45书');
                    await expect(input).toHaveValue('45');
                    for (const invalid of ['-1', '字']) {
                        await input.fill(invalid);
                        await expect(input).toHaveValue(['5', '0', '1', '0'][index]);
                    }
                    await input.clear();
                    await expect(input).toHaveValue('');
                }
                await fields[3].fill('999999');
                await expect(fields[3]).toHaveValue('999999');
                await page.reload();
                await assertInitial(fields);
                await assertDescriptions(fields);
                for (const path of storageReads) expect(mockApi.calls('GET', path).length).toBeGreaterThanOrEqual(2);
                expect(blocked).toEqual([]);
                expect(mockApi.writes()).toEqual([]);
            });
        });
        test.describe('read only', () => {
            test.use({ appPermissions: ['auth:self', 'config:read', 'storage:read'] });
            test('shows the unchanged policy with disabled inputs', async ({ page, mockApi }, info) => {
                const { fields, main, blocked } = await open(page, mockApi);
                await assertInitial(fields);
                await assertDescriptions(fields);
                await measure(fields, main.getByText(policyHint, { exact: true }), info);
                for (const field of fields) await expect(field).toBeDisabled();
                await expect(main.getByRole('button', { name: label('settingsStorage.save'), exact: true })).toBeDisabled();
                expect(blocked).toEqual([]);
                expect(mockApi.writes()).toEqual([]);
            });
        });
    });
}
