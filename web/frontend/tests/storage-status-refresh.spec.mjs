import { visitSectionFixture } from './retired-section.mjs';
import { test, expect } from './fixtures.mjs';

const meta = '/api/storage/meta', status = '/api/storage/status';
const book = { key: 'books', label: '图书目录' };
const saved = pct => ({ filesystem: { available: true, used_percent: pct, free_bytes: 3072, total_bytes: 4096 },
    categories: [{ key: 'books', units: 4 }] });
const refresh = main => main.getByRole('button', { name: /重新扫描$/ });
const calls = mock => mock.calls('GET', status).map(r => r.query);
function setup(mock, response, books = [book]) {
    mock.respond('GET', meta, { json: {categories: books} });
    mock.respond('GET', status, response);
}
test.afterEach(async ({mockApi}) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.every(r => r.method === 'GET')).toBe(true);
    expect(mockApi.requests.filter(r => r.path.startsWith('/api/storage/'))
        .every(r => [meta, status].includes(r.path))).toBe(true);
});
test.describe('read-only library storage', () => {
    test.use({appPermissions: ['auth:self', 'config:read', 'storage:read']});
    test('refresh preserves the label, pointer suppression and keyboard focus while waiting', async ({page, mockApi}) => {
        setup(mockApi, {json:saved(25)});
        const main = await visitSectionFixture(page, 'storage'), button = refresh(main);
        await expect(main.getByText('图书目录', {exact:true})).toBeVisible();
        await expect(main.locator('.settings-disk')).toContainText('25%');
        const initial = calls(mockApi);
        expect(initial.every(q => q === '')).toBe(true);
        const size = async () => { const b = await button.boundingBox(); return [b.width, b.height]; };
        const before = await size();
        let release;
        const hold = new Promise(resolve => {release = resolve;});
        mockApi.respond('GET', status, async () => { await hold; return {json:saved(50)}; });
        try {
            await button.press('Enter');
            await expect.poll(() => calls(mockApi)).toEqual([...initial,'?refresh=1']);
            await expect(button).toBeFocused();
            await expect(button).toBeEnabled();
            await expect(button).toHaveCSS('pointer-events','none');
            await expect(button.getByText('重新扫描', {exact:true})).toBeVisible();
            expect(await size()).toEqual(before);
            const b = await button.boundingBox();
            await page.mouse.click(b.x + b.width/2, b.y + b.height/2);
            await expect(button).not.toBeFocused();
            expect(calls(mockApi)).toEqual([...initial,'?refresh=1']);
            await button.press('Space');
            await expect.poll(() => calls(mockApi)).toEqual([...initial,'?refresh=1','?refresh=1']);
        } finally { release(); }
        await expect(main.locator('.settings-disk')).toContainText('50%');
        await expect(button).toBeFocused();
        await expect(button).not.toHaveCSS('pointer-events','none');
        await expect(button).toHaveClass(/cs-fluid-control/);
    });
    test('refresh failure preserves data, reports the error, and clears it after retry', async ({page,mockApi}) => {
        setup(mockApi,{json:saved(25)});
        const main = await visitSectionFixture(page, 'storage'), button = refresh(main);
        await expect(main.locator('.settings-disk')).toContainText('25%');
        const initial = calls(mockApi);
        mockApi.fail('GET',status,'图书目录状态读取失败');
        await button.click();
        const alert = main.getByRole('alert').filter({hasText:'图书目录状态读取失败'});
        await expect(alert).toBeVisible();
        await expect(main.locator('.settings-disk')).toContainText('25%');
        await expect(button).toBeFocused();
        mockApi.respond('GET',status,{json:saved(75)});
        await button.press('Enter');
        await expect(main.locator('.settings-disk')).toContainText('75%');
        await expect(alert).toHaveCount(0);
        expect(calls(mockApi)).toEqual([...initial,'?refresh=1','?refresh=1']);
    });
    test('empty refresh response clears old disk usage and leaves category metadata visible', async ({page, mockApi}) => {
        setup(mockApi, {json:saved(25)});
        const main = await visitSectionFixture(page, 'storage');
        await expect(main.locator('.settings-disk')).toContainText('25%');
        const initial = calls(mockApi);
        mockApi.respond('GET', status, {json:{}});
        await refresh(main).press('Enter');
        await expect(main.locator('.settings-disk')).toHaveCount(0);
        await expect(main.getByText('不可用', {exact:true})).toHaveCount(2);
        await expect(main.getByRole('table', {name:'分类占用与保留策略'})).toContainText('图书目录');
        await expect(main.getByRole('alert')).toHaveCount(0);
        expect(calls(mockApi)).toEqual([...initial, '?refresh=1']);
    });
    test('initial read failure retries the ordinary GET and empty response hides the gauge', async ({page,mockApi}) => {
        setup(mockApi,{status:503,json:{error:'图书资料暂不可读'}},[]);
        const main = await visitSectionFixture(page, 'storage');
        const alert = main.getByRole('alert').filter({hasText:'图书资料暂不可读'});
        await expect(alert).toBeVisible();
        const initial = calls(mockApi);
        mockApi.respond('GET',status,{json:{}});
        await alert.getByRole('button',{name:'刷新',exact:true}).press('Enter');
        await expect(alert).toHaveCount(0);
        await expect(main.getByRole('table',{name:'分类占用与保留策略'})).toContainText('暂无可清理类别');
        await expect(main.locator('.settings-disk')).toHaveCount(0);
        await expect(refresh(main)).toBeEnabled();
        expect(calls(mockApi)).toEqual([...initial,'']);
    });
});
test.describe('library user without storage access', () => {
    test.use({appPermissions:['auth:self','config:read']});
    test('no refresh button or storage request', async ({page,mockApi}) => {
        const main = await visitSectionFixture(page, 'storage');
        await expect(main.getByRole('alert').filter({hasText:'storage:read'})).toBeVisible();
        await expect(refresh(main)).toHaveCount(0);
        expect(mockApi.requests.filter(r=>r.path.startsWith('/api/storage/'))).toEqual([]);
    });
});
