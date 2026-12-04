import { visitSectionFixture } from './retired-section.mjs';
import { test, expect } from './fixtures.mjs';

const meta = '/api/storage/meta', status = '/api/storage/status';
test.use({ appPermissions: ['auth:self', 'config:read', 'storage:read'], reducedMotion: 'reduce' });
test.afterEach(async ({ mockApi }) => {
    expect(mockApi.requests.every(r => r.method === 'GET')).toBe(true);
    expect([...new Set(mockApi.requests.filter(r => r.path.startsWith('/api/storage/')).map(r => r.path + r.query))].sort())
        .toEqual([meta, status]);
});
async function open(page, mockApi, filesystem, scanned_at) {
    mockApi.respond('GET', meta, { json: { categories: [{ key: 'books', label: '馆藏书目' }] } });
    mockApi.respond('GET', status, { json: { filesystem, scanned_at, categories: [{ key: 'books', units: 12 }] } });
    const main = await visitSectionFixture(page, 'storage');
    await expect(main.getByRole('table', { name: '分类占用与保留策略' })).toContainText('馆藏书目');
    return main.locator('.settings-disk');
}
// Sample real rendered pixels; computed pseudo-element styles for native progress vary by engine.
async function paintedColors(page, track) {
    const png = (await track.screenshot()).toString('base64');
    return page.evaluate(async png => {
        const bytes = Uint8Array.from(atob(png), c => c.charCodeAt(0));
        const img = await createImageBitmap(new Blob([bytes], {type:'image/png'}));
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.canvas.width = img.width; ctx.canvas.height = img.height; ctx.drawImage(img, 0, 0);
        const rgb = f => [...ctx.getImageData(Math.floor(img.width*f), Math.floor(img.height/2),1,1).data].slice(0,3).join(',');
        const swatch = document.createElement('span');
        document.body.append(swatch);
        const theme = token => { swatch.style.color = 'var(--semi-color-' + token + ')'; return getComputedStyle(swatch).color.match(/\d+/g).slice(0,3).join(','); };
        const result = {left:rgb(.05), right:rgb(.97), normal:theme('success'), warning:theme('danger')};
        swatch.remove(); return result;
    }, png);
}
for (const theme of ['light', 'dark']) {
    test.describe(theme, { tag: theme === 'dark' ? ['@mobile'] : [] }, () => {
        test.use({ colorScheme: theme, viewport: {width: theme === 'dark' ? 390 : 1280, height:844} });
        for (const [value, percent] of [[-3,0],[0,0],[84.9,84.9],[85,85],[120,100]]) {
            test('read-only disk usage: ' + value, async ({page, mockApi}, info) => {
                const stamp = percent === 85 ? '2024-01-02T03:04:05Z' : undefined;
                const disk = await open(page, mockApi, { available:true, used_percent:value, free_bytes:2048, total_bytes:8192 }, stamp);
                const gauge = disk.getByRole('progressbar');
                await expect(gauge).toBeVisible();
                await expect(disk.getByRole('slider')).toHaveCount(0);
                await expect(disk.getByText(percent + '%', {exact:true})).toBeVisible();
                const expectedHint = '2.0 KB 可用 / 8.0 KB' + (stamp
                    ? ' · 扫描于 ' + await page.evaluate(s => new Date(s).toLocaleString('zh-CN', {hour12:false}), stamp) : '');
                await expect(disk.getByText(expectedHint, {exact:true})).toBeVisible();
                const valueNow = await gauge.evaluate(el => el instanceof HTMLProgressElement ? el.value : Number(el.getAttribute('aria-valuenow')));
                expect(valueNow).toBe(percent);
                const track = disk.locator('.semi-progress-track, progress');
                const colors = await paintedColors(page, track);
                await info.attach('gauge-pixels', {body:JSON.stringify(colors), contentType:'application/json'});
                if (percent > 0) expect(colors.left).toBe(percent >= 85 ? colors.warning : colors.normal);
                if (percent === 0) expect(colors.left).toBe(colors.right);
                if (percent !== 100) expect(colors.right).not.toBe(percent >= 85 ? colors.warning : colors.normal);
                expect(await gauge.evaluate(el => { el.focus(); return document.activeElement === el; })).toBe(false);
                await expect(gauge).toHaveAccessibleName('磁盘已用');
                await expect(gauge).toHaveAccessibleDescription(expectedHint);
            });
        }
    });
}
for (const [label, fs] of [['absent', undefined], ['unavailable',{available:false,used_percent:99}]]) {
    test(label + ': no gauge or disk hint', async ({page,mockApi}) => {
        await expect(await open(page,mockApi,fs)).toHaveCount(0);
    });
}
