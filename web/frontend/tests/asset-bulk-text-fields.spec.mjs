import { expect, label, test, visit } from './fixtures.mjs';

const books = [
    { id: 'book-one', host: 'poetry.example.test', title: '馆藏诗集', status: 'active' },
    { id: 'book-two', host: 'essays.example.test', title: '馆藏散文', status: 'active' }
];
const fields = [
    [label('assets.responsiblePerson'), '图书管理员'],
    [label('assets.department'), '阅览部门'],
    [label('assets.businessSystem'), '馆藏目录'],
    ['追加标签（逗号分隔）', '诗歌,散文'],
    ['移除标签（逗号分隔）', '待整理,草稿']
];
const errorMessage = '请至少填写一项需要修改的内容';
test.use({ appPermissions: ['auth:self', 'asset:read', 'asset:write', 'project:read'], reducedMotion: 'reduce' });

for (const [width, colorScheme] of [[1440, 'light'], [390, 'dark']]) {
    test(`bulk book drafts, empty validation and focus at ${width}px`, async ({ page, mockApi }, info) => {
        const blocked = [];
        const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', '/api/assets']);
        await page.route('**/api/**', route => {
            const request = route.request(), path = new URL(request.url()).pathname;
            if (request.method() === 'GET' && allowed.has(path)) return route.fallback();
            blocked.push(request.method() + ' ' + path);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
        mockApi.respond('GET', '/api/assets', { json: { assets: books, total: books.length } });
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        const main = await visit(page, 'asset-library');
        const table = main.getByRole('table', { name: label('nav.assetLibrary') });
        const trigger = main.getByRole('button', { name: label('assets.bulkEdit'), exact: true });
        await expect(trigger).toBeDisabled();
        for (const book of books) await table.getByRole('checkbox', { name: book.host, exact: true }).check();
        await trigger.press('Enter');
        const drawer = page.getByRole('dialog', { name: label('assets.bulkEdit') });
        const count = drawer.getByText('将修改 2 个资产；空白字段保持原值。', { exact: true });
        await expect(count).toBeVisible();
        const inputs = fields.map(([name]) => drawer.getByRole('textbox', { name, exact: true }));
        await expect(drawer.getByRole('textbox')).toHaveCount(5);
        const metrics = await drawer.evaluate((el, names) => {
            const box = el.getBoundingClientRect();
            const find = name => Array.from(el.querySelectorAll('input')).find(input => input.placeholder === name);
            return names.map(name => {
                const input = find(name), rect = (input.closest('.semi-input-wrapper') ?? input).getBoundingClientRect();
                return { x: rect.x - box.x, width: rect.width, height: rect.height };
            });
        }, fields.map(([name]) => name));
        expect(metrics).toEqual(fields.map((_, i) => ({
            x: width === 390 || i % 2 ? 24 : 315, width: width === 390 ? 342 : 281, height: 32
        })));
        await info.attach('input-metrics', { body: JSON.stringify(metrics), contentType: 'application/json' });
        await info.attach('count-metrics', { body: JSON.stringify(await count.evaluate(el => {
            const css = getComputedStyle(el), { width, height } = el.getBoundingClientRect();
            return { width, height, font: css.fontSize, line: css.lineHeight, color: css.color };
        })), contentType: 'application/json' });

        // Empty submission only; all later non-empty values are cancelled.
        const confirm = drawer.getByRole('button', { name: label('common.ok'), exact: true });
        await confirm.press('Enter');
        const message = drawer.getByText(errorMessage, { exact: true });
        await expect(message).toBeVisible();
        await expect(drawer.getByRole('alert')).toHaveText(errorMessage);
        const errorBox = await message.evaluate(el => {
            const { width, height } = el.closest('.asset-library-form-error').getBoundingClientRect();
            return { width, height };
        });
        expect(errorBox).toEqual({ width: width === 390 ? 342 : 572, height: 44 });
        await info.attach('error-metrics', { body: JSON.stringify(errorBox), contentType: 'application/json' });
        await inputs[0].focus();
        for (const [i, input] of inputs.entries()) {
            await expect(input).toBeFocused();
            await expect(input).toHaveAttribute('aria-label', fields[i][0]);
            await expect(input).toHaveAttribute('placeholder', fields[i][0]);
            await expect(input).toHaveValue('');
            await input.fill(fields[i][1]);
            if (i + 1 < inputs.length) await page.keyboard.press('Tab');
        }
        for (const [i, input] of inputs.entries()) await expect(input).toHaveValue(fields[i][1]);
        const cancel = drawer.getByRole('button', { name: label('common.cancel'), exact: true });
        await page.keyboard.press('Tab');
        await expect(cancel).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(drawer).toBeHidden();
        await expect(trigger).toBeFocused();
        await trigger.press('Enter');
        for (const input of inputs) await expect(input).toHaveValue('');
        await expect(drawer.getByText(errorMessage, { exact: true })).toHaveCount(0);
        await cancel.press('Enter');
        await expect(drawer).toBeHidden();
        expect(blocked).toEqual([]);
        expect(mockApi.writes()).toEqual([]);
        expect(mockApi.requests.every(r => r.method === 'GET' && allowed.has(r.path))).toBe(true);
    });
}
