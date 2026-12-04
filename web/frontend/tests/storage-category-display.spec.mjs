import { visitSectionFixture } from './retired-section.mjs';
import { test, expect } from './fixtures.mjs';

const root = '/fictional/library/' + 'bibliography-'.repeat(12) + 'volumes';
const categories = [
    { key: 'books', label: '馆藏书目', hint: '已编目的图书档案' },
    { key: 'maps', label: '地图目录', hint: '待整理的馆藏地图档案' },
    { key: 'notes', label: '读书笔记' }
];
const meta = '/api/storage/meta', status = '/api/storage/status';
async function open(page, mockApi) {
    mockApi.respond('GET', meta, { json: { categories } });
    mockApi.respond('GET', status, { json: { categories: [
        { key: 'books', root, bytes: 4096, units: 12, reclaimable_bytes: 1024, reclaimable_units: 4, orphan_units: 2, skipped_active: 1 },
        { key: 'maps', missing: true, root: '/fictional/library/maps' }, { key: 'notes', reclaimable_bytes: 0, reclaimable_units: 0 }
    ] } });
    return visitSectionFixture(page, 'storage');
}
test.afterEach(async ({ mockApi }) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.every(r => r.method === 'GET')).toBe(true);
});

for (const [theme, width] of [['light', 1280], ['dark', 390]]) {
    test.describe(theme, { tag: width === 390 ? ['@mobile'] : [] }, () => {
        test.use({ appPermissions: ['auth:self', 'config:read', 'storage:read'], colorScheme: theme,
            viewport: { width, height: 860 }, reducedMotion: 'reduce' });
        test('library archive categories: values, placement, colors and complete tooltips', async ({ page, mockApi }, info) => {
            const main = await open(page, mockApi);
            const table = main.getByRole('table', { name: '分类占用与保留策略' });
            const [book, map, notes] = categories.map(c => table.getByRole('row').filter({ hasText: c.label }));
            const cell = (row, i) => row.getByRole('cell').nth(i);
            await expect(table.getByRole('columnheader')).toHaveText(['类别','目录','项目数','占用','可回收','保留天数','启用']);
            await expect(cell(book, 1)).toHaveText(root);
            const storageReads = () => mockApi.requests.filter(r => r.path.startsWith('/api/storage/'));
            const initial = storageReads().map(r => r.path).sort();
            // Development StrictMode mounts effects twice; neither hover nor focus should fetch again.
            const dev = await page.evaluate(() => Boolean(document.querySelector('script[src*="/@vite/client"]')));
            expect(initial).toEqual(dev ? [meta, meta, status, status] : [meta, status]);
            for (const i of [1, 2, 3, 4]) await expect(cell(map, i)).toHaveText('—');
            await expect(cell(notes, 1)).toHaveText('—');
            await expect(cell(notes, 4)).toContainText('0 项');
            await expect(cell(notes, 4)).not.toContainText('含孤儿');
            const title = cell(map, 0).getByText('地图目录', { exact: true });
            const unused = cell(map, 0).getByText('未使用', { exact: true });
            const size = cell(book, 4).getByText('1.0 KB', { exact: true });
            const detail = cell(book, 4).getByText('4 项 · 含孤儿 2 · 跳过活跃 1', { exact: true });
            const layout = async loc => loc.evaluate(el => {
                const b = el.getBoundingClientRect(), s = getComputedStyle(el);
                return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, color: s.color,
                    font: s.fontSize, line: s.lineHeight, weight: s.fontWeight };
            });
            const [a,b,c,d] = await Promise.all([title,unused,size,detail].map(layout));
            await info.attach('library-layout', { body: JSON.stringify({a,b,c,d}), contentType:'application/json' });
            expect(a.left).toBeCloseTo(b.left, 0); expect(b.top - a.bottom).toBe(4);
            expect(c.right).toBeCloseTo(d.right, 0); expect(d.top - c.bottom).toBe(4);
            for (const strong of [a, c]) expect(strong).toMatchObject({ color: theme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(24, 23, 27)', font: '14px', line: '20px', weight: '600' });
            for (const small of [b, d]) expect(small).toMatchObject({ color: theme === 'dark' ? 'rgb(161, 161, 170)' : 'rgb(89, 86, 96)', font: '12px', line: '16px', weight: '400' });
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
            await title.hover();
            await expect(page.getByText(categories[1].hint, { exact: true })).toBeVisible();
            await cell(map, 1).getByText('—').hover();
            await expect(page.getByText('/fictional/library/maps', {exact:true})).toBeVisible();
            const path = cell(book, 1).getByText(root, {exact: true});
            // The full wrapped directory remains readable in the table before hovering.
            const endFits = await path.evaluate(el => {
                const range = document.createRange();
                range.selectNodeContents(el);
                const lines = range.getClientRects();
                return lines[lines.length - 1].bottom <= el.getBoundingClientRect().bottom + 1;
            });
            expect(endFits).toBe(true);
            await path.hover();
            const copies = page.getByText(root, {exact:true});
            await expect(copies).toHaveCount(2);
            const tip = copies.last();
            await expect(tip).toBeVisible();
            const box = await tip.boundingBox();
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
            await page.mouse.move(0, 0);
            await expect(copies).toHaveCount(1);
            await page.keyboard.press('Tab');
            await path.focus();
            await expect(copies).toHaveCount(2);
            await page.keyboard.press('Escape');
            await expect(copies).toHaveCount(1);
            const reads = storageReads();
            expect(reads.map(r => r.path).sort()).toEqual(initial);
            expect(reads.every(r => r.query === '')).toBe(true);
        });
    });
}
test.describe('without storage read', () => {
    test.use({ appPermissions: ['auth:self','config:read'] });
    test('permission notice only, no storage reads', async ({ page, mockApi }) => {
        const main = await open(page, mockApi);
        await expect(main.getByRole('alert').filter({hasText:'storage:read'})).toBeVisible();
        await expect(main.getByRole('table', {name:'分类占用与保留策略'})).toHaveCount(0);
        expect(mockApi.requests.filter(r => r.path.startsWith('/api/storage/'))).toEqual([]);
    });
});
