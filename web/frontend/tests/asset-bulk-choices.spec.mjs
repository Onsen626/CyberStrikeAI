import { expect, test, visit } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'asset:read', 'asset:write'] });
const book = { id: 'book-31', host: '地方志第三十一册', title: '图书目录' };
const fields = [
    ['状态', ['活跃', '停用']],
    ['环境', ['生产', '预发布', '测试', '开发', '其他']],
    ['重要性', ['核心', '重要', '一般', '低']],
];
for (const width of [1440, 390]) test('book metadata choices preserve menu placement, choices and cancel at ' + width,
    async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 860 });
        mockApi.respond('GET', '/api/assets', { json: { assets: [book], total: 1 } });
        const main = await visit(page, 'asset-library');
        await main.getByRole('checkbox', { name: book.host }).check();
        const launch = main.getByRole('button', { name: '批量编辑', exact: true });
        await launch.click();
        const dialog = page.getByRole('dialog', { name: '批量编辑' });
        const boxes = dialog.getByRole('combobox');
        await expect(boxes).toHaveCount(3);
        for (const [i, [label, names]] of fields.entries()) {
            const field = boxes.nth(i);
            await expect(field).toContainText(label);
            await expect(field).toHaveCSS('height', '32px');
            await field.press('Enter');
            const options = dialog.getByRole('option');
            await expect(options).toHaveText(names);
            const last = options.last();
            await expect.poll(() => last.evaluate(el => {
                const r = el.getBoundingClientRect();
                return r.left >= 0 && r.right <= innerWidth && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            })).toBe(true);
            await last.click();
            await expect(field).toContainText(names.at(-1));
            const clear = dialog.getByRole('button', { name: '清除选择：' + label, exact: true });
            await dialog.getByRole('heading').hover();
            await expect(clear).toBeHidden({ timeout: 1200 });
            await field.hover();
            await expect(clear).toBeVisible();
            await clear.click();
            await expect(field).toContainText(label);
            await expect(field).toBeFocused();
            await field.press('Enter');
            await options.first().click();
            await expect(field).toContainText(names[0]);
        }
        await boxes.last().press('Enter');
        await expect(dialog.getByRole('option').first()).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(launch).toBeFocused();
        await launch.press('Enter');
        for (const [i, [label]] of fields.entries()) await expect(boxes.nth(i)).toContainText(label);
        for (const [i, [label]] of fields.entries()) await expect(boxes.nth(i)).toHaveAccessibleName(label);
        await dialog.getByRole('button', { name: '取消' }).click();
        await expect(launch).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
    });
