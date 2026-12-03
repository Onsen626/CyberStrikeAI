import { expect, label, test, visit } from './fixtures.mjs';

const book = {
    id: 'library-catalog', host: 'catalog.example.test', title: '古籍书目', department: '图书整理组',
    business_system: '馆藏目录', country: '书香国', province: '书林州', city: '卷册城', responsible_person: '林书页'
};
const fields = [
    ['title', 'assets.pageTitle', '页面标题'],
    ['country', 'assets.country', '国家/地区'],
    ['province', 'assets.province', '省份/州'],
    ['city', 'assets.city', '城市'],
    ['responsible_person', 'assets.responsiblePerson', '负责人'],
    ['department', 'assets.department', '部门'],
    ['business_system', 'assets.businessSystem', '业务系统']
];
const allowed = ['/api/auth/validate', '/api/notifications/summary', '/api/assets', '/api/projects'];
async function openCatalog(page, mockApi) {
    await page.route('**/*', route => {
        const req = route.request(), path = new URL(req.url()).pathname;
        if (req.method() === 'GET' && (!path.startsWith('/api/') || allowed.includes(path) || path === '/api/assets/' + book.id + '/facts')) return route.fallback();
        mockApi.unexpected.push(req.method() + ' ' + req.url());
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/assets', { json: { assets: [book], total: 1 } });
    mockApi.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
    return visit(page, 'asset-library');
}

test.use({ appPermissions: ['auth:self', 'asset:read', 'asset:write', 'project:read'] });

for (const width of [1440, 390]) {
    test('library editor preserves ordinary drafts and field geometry at ' + width, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        const main = await openCatalog(page, mockApi);
        const row = main.getByRole('row').filter({ hasText: book.host });
        const edit = row.getByRole('button', { name: '编辑', exact: true });
        const dialog = page.getByRole('dialog', { name: label('assets.editAssetTitle', '编辑资产') });
        const inputs = fields.map(([, key, fallback]) => dialog.getByRole('textbox', { name: label(key, fallback), exact: true }));
        await edit.press('Enter');
        await expect(dialog).toBeVisible();
        const dimensions = [];
        for (const [i, input] of inputs.entries()) {
            const field = fields[i][0];
            await expect(input).toHaveAttribute('id', field);
            await expect(input).toHaveAccessibleName(label(fields[i][1], fields[i][2]));
            await expect(input).toHaveValue(book[field]);
            dimensions.push(await input.evaluate(el => {
                const box = el.getBoundingClientRect(), parent = el.closest('.semi-form-field-main').getBoundingClientRect();
                return [box.width, box.height, box.left - parent.left, box.top - parent.top, parent.height];
            }));
        }
        const nativeDimensions = [width === 1440 ? 226 : 340, 30, 1, 1, 32];
        expect(dimensions).toEqual(fields.map(() => nativeDimensions));
        console.log('editor dimensions:', width, JSON.stringify(dimensions));
        await inputs[0].focus();
        await page.keyboard.press('Tab');
        await expect(dialog.getByRole('textbox', { name: label('assets.serverProduct', '服务 / 产品'), exact: true })).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(inputs[0]).toBeFocused();
        await inputs[1].focus();
        for (const next of inputs.slice(2)) {
            await page.keyboard.press('Tab');
            await expect(next).toBeFocused();
        }
        for (const input of inputs) {
            await input.fill('');
            await expect(input).toHaveValue('');
            await expect(input).not.toHaveAttribute('aria-invalid', 'true');
            await input.fill('未保存的书目草稿');
            await input.press('End');
            await page.keyboard.type(' A');
            await expect(input).toHaveValue('未保存的书目草稿 A');
        }

        // The explicitly blank address is invalid, so this exercises local validation only.
        const target = dialog.getByLabel(label('assets.assetAddress', '资产地址'), { exact: true });
        await target.fill('');
        await dialog.getByRole('button', { name: label('common.save', '保存'), exact: true }).press('Enter');
        await expect(target).toHaveAttribute('aria-invalid', 'true');
        const required = dialog.getByText(label('assets.targetRequired', '请输入资产地址'), { exact: false });
        await expect(required).toBeVisible();
        for (const input of inputs) await expect(input).toHaveValue('未保存的书目草稿 A');
        const slots = await Promise.all(inputs.map(input => input.getAttribute('data-slot')));
        await dialog.getByRole('button', { name: label('common.cancel', '取消'), exact: true }).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(edit).toBeFocused();
        await edit.press('Enter');
        for (const [i, input] of inputs.entries()) await expect(input).toHaveValue(book[fields[i][0]]);
        await expect(target).toHaveValue(book.host);
        await expect(required).toHaveCount(0);
        await expect(target).not.toHaveAttribute('aria-invalid', 'true');
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(edit).toBeFocused();
        expect(mockApi.requests.every(r => r.method === 'GET' && allowed.includes(r.path))).toBe(true);
        expect(slots).toEqual(fields.map(() => 'input'));
    });
}


test.describe('read-only catalogue', () => {
    test.use({ appPermissions: ['auth:self', 'asset:read', 'project:read'] });
    test('read-only access leaves location and contact data as display text', async ({ page, mockApi }) => {
        const main = await openCatalog(page, mockApi);
        const row = main.getByRole('row').filter({ hasText: book.host });
        await expect(row.getByRole('button', { name: '编辑', exact: true })).toHaveCount(0);
        const view = row.getByRole('button', { name: '查看', exact: true });
        const facts = '/api/assets/' + book.id + '/facts';
        mockApi.respond('GET', facts, { json: { facts: [] } });
        await view.press('Enter');
        const detail = page.getByRole('dialog', { name: label('assets.detailTitle', '资产详情') });
        await expect(detail.getByText([book.country, book.province, book.city].join(' / '), { exact: true })).toBeVisible();
        await expect(detail.getByText(book.responsible_person, { exact: true })).toBeVisible();
        await expect(detail.getByRole('button', { name: '编辑', exact: true })).toHaveCount(0);
        await detail.getByRole('button', { name: '关闭', exact: true }).first().press('Enter');
        await expect(detail).toBeHidden();
        await expect(view).toBeFocused();
        expect(mockApi.requests.every(r => r.method === 'GET' && [...allowed, facts].includes(r.path))).toBe(true);
    });
});
