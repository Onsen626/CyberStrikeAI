import { expect, label, test, visit } from './fixtures.mjs';

const fixture = { id: 'library-tags', host: '馆藏图书目录', title: '江南书目' };
const seed = Array.from({ length: 29 }, (_, i) => '馆藏书目分类' + String(i + 1).padStart(2, '0'));
const reads = ['/api/auth/validate', '/api/notifications/summary', '/api/assets', '/api/projects'];
test.use({ appPermissions: ['auth:self', 'asset:read', 'asset:write', 'project:read'] });

async function open(page, mockApi, width, tags) {
    await page.setViewportSize({ width, height: 850 });
    await page.route('**/*', route => {
        const req = route.request(), path = new URL(req.url()).pathname;
        if (req.method() === 'GET' && (!path.startsWith('/api/') || reads.includes(path))) return route.fallback();
        mockApi.unexpected.push(req.method() + ' ' + req.url());
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/assets', { json: { assets: [{ ...fixture, tags }], total: 1 } });
    mockApi.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
    const main = await visit(page, 'asset-library');
    const trigger = main.getByRole('row').filter({ hasText: fixture.host }).getByRole('button', { name: '编辑', exact: true });
    await trigger.press('Enter');
    const dialog = page.getByRole('dialog', { name: label('assets.editAssetTitle', '编辑资产') });
    const field = dialog.locator('.semi-form-field').filter({ has: page.getByText(label('assets.tagsLabel', '标签'), { exact: true }) });
    const input = field.getByRole('textbox').or(field.getByRole('combobox'));
    await expect(input).toHaveCount(1);
    async function cancel() {
        await dialog.getByRole('button', { name: label('common.cancel', '取消'), exact: true }).press('Enter');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
    }
    const chip = text => field.getByRole('button', { name: 'Closable Tag: ' + text, exact: true })
        .or(field.getByRole('button', { name: 'Remove ' + text, exact: true }));
    return { input, field, dialog, trigger, cancel, chip };
}
test.afterEach(({ mockApi }) => {
    expect(mockApi.requests.every(r => r.method === 'GET' && reads.includes(r.path))).toBe(true);
});

test('Enter handles the original literal comma separator', async ({ page, mockApi }) => {
    const { input, chip, cancel } = await open(page, mockApi, 1440, []);
    await input.fill('诗集');
    await input.press('Enter');
    await expect(chip('诗集')).toHaveCount(1);

    await input.focus();
    await page.keyboard.type('A,B');
    await expect(input).toHaveValue('A,B');
    await input.press('Enter');
    await expect(chip('A,B')).toHaveCount(1);
    await expect(chip('A')).toHaveCount(0);

    await input.fill('画册，传记');
    await expect(input).toHaveValue('画册，传记');
    await input.press('Enter');
    await expect(chip('画册，传记')).toHaveCount(1);
    await expect(chip('画册')).toHaveCount(0);

    await input.fill('地方志,，古籍');
    await input.press('Enter');
    await expect(chip('地方志')).toHaveCount(1);
    await expect(chip('古籍')).toHaveCount(1);
    await expect(chip('地方志,，古籍')).toHaveCount(0);
    await expect(input).toHaveValue('');

    await cancel();
});

test('a repeated title is kept as a second tag', async ({ page, mockApi }) => {
    const { input, chip, cancel } = await open(page, mockApi, 1440, ['诗集']);
    await input.fill('诗集');
    await input.press('Enter');
    await expect(chip('诗集')).toHaveCount(2);
    await cancel();
});

test('blur adds the draft and Cancel restores the original', { tag: '@mobile' }, async ({ page, mockApi }) => {
    const { input, chip, dialog, trigger, cancel } = await open(page, mockApi, 390, ['原始馆藏']);
    await input.fill('未保存的图书标签');
    const title = dialog.locator('#title');
    await title.focus();
    await expect(title).toBeFocused();
    await expect(chip('未保存的图书标签')).toBeVisible();
    await expect(input).toHaveValue('');
    await cancel();
    await trigger.press('Enter');
    await expect(chip('原始馆藏')).toBeVisible();
    await expect(chip('未保存的图书标签')).toHaveCount(0);
    await expect(input).toHaveValue('');
    await cancel();
});

test('Backspace and the remove button delete existing tags', { tag: '@mobile' }, async ({ page, mockApi }) => {
    const { input, field, chip, cancel } = await open(page, mockApi, 390, ['原始馆藏', '最后一册']);
    await input.press('Backspace');
    await expect(chip('最后一册')).toHaveCount(0);
    await expect(chip('原始馆藏')).toBeVisible();
    const remove = field.locator('.semi-tag-close').or(field.getByRole('button', { name: 'Remove 原始馆藏', exact: true }));
    await remove.click();
    await expect(chip('原始馆藏')).toHaveCount(0);
    await cancel();
});

test('caps a tag at 64 characters', async ({ page, mockApi }) => {
    const { input, chip, cancel } = await open(page, mockApi, 1440, []);
    const tag = '书'.repeat(64);
    await input.fill(tag);
    await input.press('End');
    await page.keyboard.insertText('册');
    await expect(input).toHaveValue(tag);
    await input.press('Enter');
    await expect(chip(tag)).toHaveCount(1);
    await expect(chip(tag + '册')).toHaveCount(0);
    const first = '画'.repeat(64), second = '卷'.repeat(64);
    await input.fill(first + ',，' + second);
    await expect(input).toHaveValue(first + ',，' + second);
    await input.press('Enter');
    await expect(chip(first)).toHaveCount(1);
    await expect(chip(second)).toHaveCount(1);
    await cancel();
});

test('caps the collection at 30 and keeps the chips within the narrow field', async ({ page, mockApi }) => {
    const { field, input, chip, cancel } = await open(page, mockApi, 390, seed);
    const first = await chip(seed[0]).boundingBox(), last = await chip(seed.at(-1)).boundingBox();
    const outer = await field.boundingBox();
    expect(last.y).toBeGreaterThan(first.y);
    for (const box of [first, last]) {
        expect(box.x).toBeGreaterThanOrEqual(outer.x);
        expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width);
    }
    await input.fill('第三十册');
    await input.press('Enter');
    await expect(chip('第三十册')).toHaveCount(1);
    await input.fill('第三十一册');
    await input.press('Enter');
    await expect(chip('第三十一册')).toHaveCount(0);
    await expect(input).toHaveValue('');
    for (const tag of seed) await expect(chip(tag)).toHaveCount(1);
    await cancel();
});

test('Enter during a Chromium composition and after committing it', async ({ page, mockApi }) => {
    const { input, chip, cancel } = await open(page, mockApi, 1440, []);
    await input.focus();
    const events = [];
    await page.exposeFunction('recordCatalogComposition', event => events.push(event));
    await input.evaluate(el => el.addEventListener('keydown', event => window.recordCatalogComposition({
        key: event.key, keyCode: event.keyCode, isComposing: event.isComposing
    }), { once: true }));
    const browserInput = await page.context().newCDPSession(page);
    try {
        await browserInput.send('Input.imeSetComposition', { text: 'difangzhi', selectionStart: 9, selectionEnd: 9 });
        await expect(input).toHaveValue('difangzhi');
        await page.keyboard.press('Enter');
        await expect.poll(() => events).toEqual([{ key: 'Enter', keyCode: 13, isComposing: true }]);
        // Chromium sends keyCode 13 for this sequence. The original field adds the preedit text.
        await expect(chip('difangzhi')).toHaveCount(1);
        await expect(input).toHaveValue('');
        await expect(input).toBeFocused();
        await browserInput.send('Input.insertText', { text: '地方志' });
        await expect(input).toHaveValue('地方志');
        await page.keyboard.press('Enter');
        await expect(chip('地方志')).toHaveCount(1);
        await expect(chip('difangzhi')).toHaveCount(1);
        await expect(input).toHaveValue('');
    } finally {
        await browserInput.detach();
    }
    await cancel();
});

test('composition completion truncates an overlong segment and discards subsequent segments', async ({ page, mockApi }) => {
    const { input, chip, cancel } = await open(page, mockApi, 1440, []);
    await input.focus();
    const cap = '书'.repeat(64);
    const pending = cap + '册,，地方志';
    const browserInput = await page.context().newCDPSession(page);
    try {
        await browserInput.send('Input.imeSetComposition', {
            text: pending, selectionStart: pending.length, selectionEnd: pending.length
        });
        await expect(input).toHaveValue(pending);
        await browserInput.send('Input.insertText', { text: pending });
        await expect(input).toHaveValue(cap);
        await page.keyboard.press('Enter');
        await expect(chip(cap)).toHaveCount(1);
        await expect(chip('地方志')).toHaveCount(0);
    } finally {
        await browserInput.detach();
    }
    await cancel();
});

test('Enter and Space do not remove a focused original chip', { tag: '@mobile' }, async ({ page, mockApi }) => {
    const { input, chip, cancel } = await open(page, mockApi, 390, ['地方志', '藏书目录']);
    await input.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(chip('藏书目录')).toBeFocused();
    for (const [key, name] of [['Enter', '藏书目录'], ['Space', '地方志']]) {
        const tag = chip(name);
        await tag.focus();
        await page.keyboard.press(key);
        await expect.soft(tag).toBeFocused({ timeout: 1000 });
    }
    await cancel();
});

test('chip keyboard deletion and focus match the existing tab order', { tag: '@mobile' }, async ({ page, mockApi }) => {
    const { input, dialog, chip, cancel } = await open(page, mockApi, 390, ['原始馆藏', '地方志', '藏书目录']);
    await input.focus();
    await page.keyboard.press('Shift+Tab');
    await expect(chip('藏书目录')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(chip('地方志')).toBeFocused();
    await page.keyboard.press('Delete');
    await expect(chip('地方志')).toHaveCount(0);
    await expect(dialog).toBeFocused();
    await chip('原始馆藏').focus();
    await page.keyboard.press('Backspace');
    await expect(chip('原始馆藏')).toHaveCount(0);
    await expect(dialog).toBeFocused();
    await input.press('Backspace');
    await expect(chip('藏书目录')).toHaveCount(0);
    await expect(input).toBeFocused();
    await cancel();
});
