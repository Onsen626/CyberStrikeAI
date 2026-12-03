import { test, expect, visit } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'knowledge:read', 'knowledge:write'] });
const book = { id: 'book-17', category: '地方志', title: '江南书目', content: '馆藏版本\n卷一：水乡' };
const keys = ['category', 'title', 'content'];
const labels = [/分类/, /标题/, /内容（Markdown）/];
const messages = ['请输入分类', '请输入标题', '请输入内容'];

async function openCatalog(page, mockApi) {
    mockApi.respond('GET', '/api/knowledge/items', { json: { items: [book], total: 1 } });
    const main = await visit(page, 'knowledge-management');
    const edit = main.getByRole('row').filter({ hasText: book.title }).getByRole('button', { name: '编辑', exact: true });
    return { edit, add: main.getByRole('button', { name: /新增知识$/ }) };
}

test.afterEach(async ({ mockApi }) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.every(r => r.method === 'GET')).toBe(true);
});

test('book editor initializes in field order and discards drafts; both modes retain required errors', async ({ page, mockApi }) => {
    const { edit, add } = await openCatalog(page, mockApi);
    for (const [trigger, title, initial] of [[edit, '编辑知识项', book], [add, '新增知识项', {}]]) {
        await trigger.click();
        const dialog = page.getByRole('dialog', { name: title, exact: true });
        const fields = labels.map(label => dialog.getByRole('textbox', { name: label }));
        await expect(dialog.getByRole('textbox')).toHaveCount(3);
        for (const [i, field] of fields.entries()) {
            await expect(dialog.getByRole('textbox').nth(i)).toHaveAccessibleName(labels[i]);
            await expect(field).toHaveValue(initial[keys[i]] || '');
            await field.fill('');
        }
        await dialog.getByRole('button', { name: '确定', exact: true }).click();
        for (const msg of messages) await expect(dialog.getByText(msg, { exact: true })).toBeVisible();
        for (const [i, field] of fields.entries()) await field.fill(book[keys[i]] + '（草稿）');
        for (const [i, field] of fields.entries()) await expect(field).toHaveValue(book[keys[i]] + '（草稿）');
        await dialog.getByRole('button', { name: '取消', exact: true }).click();
        await expect(dialog).toBeHidden();
        await trigger.click();
        for (const [i, field] of fields.entries()) await expect(field).toHaveValue(initial[keys[i]] || '');
        for (const msg of messages) await expect(dialog.getByText(msg, { exact: true })).toHaveCount(0);
        await dialog.getByRole('button', { name: '取消', exact: true }).click();
    }
});

for (const fixed of [false, true]) {
    test('body grows, caps at 24 lines and shrinks; fixed field sizing = ' + fixed, async ({ page, mockApi }, testInfo) => {
        const { edit } = await openCatalog(page, mockApi);
        await edit.click();
        const body = page.getByRole('dialog', { name: '编辑知识项' }).getByRole('textbox', { name: /内容/ });
        if (fixed) await page.addStyleTag({ content: 'textarea { field-sizing: fixed !important; }' });
        const measurements = [];
        for (const lines of [1, 10, 15, 24, 36, 1]) {
            await body.fill(Array.from({ length: lines }, (_, i) => '书目 ' + i).join('\n'));
            const size = await body.evaluate(async el => {
                await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                return { height: el.getBoundingClientRect().height, line: parseFloat(getComputedStyle(el).lineHeight), overflow: el.scrollHeight - el.clientHeight };
            });
            measurements.push({ lines, ...size });
        }
        await testInfo.attach('body-measurements', { body: JSON.stringify(measurements), contentType: 'application/json' });
        const [short, ten, mid, cap, long, shrunk] = measurements;
        expect(short.height).toBe(210); // Baseline: 10 rows at 20px plus 10px padding/borders.
        expect(ten.height).toBe(short.height);
        expect(mid.height - short.height).toBeCloseTo(5 * short.line, 0);
        expect(cap.height - ten.height).toBeCloseTo(14 * short.line, 0);
        expect(long.height).toBe(cap.height);
        expect(long.overflow).toBeGreaterThan(0);
        expect(shrunk.height).toBe(short.height);
    });
}

test('category and title use the existing Fluid input adapter', async ({ page, mockApi }) => {
    const { edit } = await openCatalog(page, mockApi);
    await edit.click();
    const dialog = page.getByRole('dialog', { name: '编辑知识项' });
    for (const label of labels.slice(0, 2)) await expect(dialog.getByRole('textbox', { name: label })).toHaveAttribute('data-slot', 'input');
});
