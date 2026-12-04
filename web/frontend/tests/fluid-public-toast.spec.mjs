import { test, expect, visit } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'knowledge:read'] });
const hits = [{ title: '借书指南', shelf: '三楼' }];
const record = { id: 'reading', query: '借书指南在哪一层？', retrievedItems: hits };
const alerts = page => page.getByRole('alert').and(page.locator('[data-slot="banner"]'));

async function openRecord(page, mockApi) {
    mockApi.respond('GET', '/api/knowledge/retrieval-logs', { json: { logs: [record], total: 1 } });
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async text => {
            if (window.denyCopy) throw new Error('剪贴板暂时不可用');
            window.copied = text;
        } },
    }));
    const main = await visit(page, 'knowledge-retrieval-logs');
    const trigger = main.getByRole('button', { name: record.query });
    await trigger.click();
    return page.getByRole('dialog', { name: '检索日志详情' });
}

for (const theme of ['light', 'dark']) {
    test(theme + ': copy result, dismiss with keyboard, and continue using retrieval details', async ({ page, mockApi }) => {
        await page.emulateMedia({ colorScheme: theme });
        const dialog = await openRecord(page, mockApi);
        const copy = dialog.getByRole('button', { name: '复制', exact: true });
        await copy.click();
        expect(await page.evaluate(() => window.copied)).toBe(JSON.stringify(hits, null, 2));
        const result = alerts(page).filter({ hasText: '已复制' });
        await expect(result).toBeVisible({ timeout: 1500 });
        await expect(result).not.toHaveCSS('box-shadow', 'none');
        await expect(result).toHaveCSS('border-top-width', '1px');
        await expect(copy).toBeFocused();
        const box = await result.boundingBox();
        expect(Math.abs(box.x + box.width / 2 - page.viewportSize().width / 2)).toBeLessThan(2);
        expect(box.y).toBeCloseTo(12, 0);
        const color = await result.evaluate(el => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
        expect(color).toEqual(theme === 'light' ? ['rgb(24, 23, 27)', 'rgb(255, 255, 255)'] : ['rgb(255, 255, 255)', 'rgb(26, 26, 36)']);
        const close = result.getByRole('button', { name: '关闭' });
        await copy.press('Tab');
        await expect(dialog.getByRole('button', { name: '收起' })).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(close).toBeFocused();
        await close.press('Enter');
        await expect(result).toHaveCount(0);
        await expect(copy).toBeFocused();
        await page.evaluate(() => { window.denyCopy = true; });
        await copy.click();
        const failure = alerts(page).filter({ hasText: '剪贴板暂时不可用' });
        await failure.getByRole('button', { name: '关闭' }).click();
        await expect(copy).toBeFocused();
        await dialog.getByRole('button', { name: '收起' }).click();
        await expect(dialog.locator('pre')).toBeHidden();
        await dialog.getByRole('button', { name: '展开' }).click();
        await expect(dialog.locator('pre')).toHaveText(JSON.stringify(hits, null, 2));
        expect(mockApi.writes()).toEqual([]);
    });
}

test('shared helpers append in order and restart only the hovered timer on leave', async ({ page, mockApi }) => {
    await openRecord(page, mockApi);
    await page.evaluate(async () => { window.feedback = await import('/static/app/src/components/ui.jsx'); });
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => {
        window.feedback.toastSuccess('第一条');
        window.feedback.toastWarning('第二条');
        window.feedback.toastError(null, '第三条');
    });
    const notices = alerts(page);
    await expect(notices).toHaveText(['第一条', '第二条', '第三条']);
    expect(await notices.evaluateAll(els => els.map(el => el.dataset.status))).toEqual(['success', 'warning', 'error']);
    const positions = await notices.evaluateAll(els => els.map(el => el.getBoundingClientRect().top));
    expect(positions[0]).toBeLessThan(positions[1]);
    expect(positions[1]).toBeLessThan(positions[2]);
    await page.clock.fastForward(1999);
    await expect(notices).toHaveCount(3);
    await page.clock.fastForward(1);
    await expect(notices).toHaveText(['第二条', '第三条']);
    await notices.first().hover();
    await page.clock.fastForward(1999);
    await expect(notices).toHaveCount(2);
    await page.clock.fastForward(1);
    await expect(notices).toHaveText(['第二条']);
    await page.mouse.move(0, 0);
    await page.clock.fastForward(2999);
    await expect(notices).toHaveText(['第二条']);
    await page.clock.fastForward(1);
    await expect(notices).toHaveCount(0);
    expect(mockApi.writes()).toEqual([]);
});

test('closing retrieval details preserves the original notification deadline', async ({ page, mockApi }) => {
    const dialog = await openRecord(page, mockApi);
    const copy = dialog.getByRole('button', { name: '复制', exact: true });
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await copy.click();
    const notice = alerts(page).filter({ hasText: '已复制' });
    await expect(notice).toBeVisible();
    await page.clock.fastForward(1500);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(notice).toBeVisible();
    await page.clock.fastForward(499);
    await expect(notice).toBeVisible();
    await page.clock.fastForward(1);
    await expect(notice).toHaveCount(0);
    await expect(page.getByRole('button', { name: record.query })).toBeFocused();
    expect(mockApi.writes()).toEqual([]);
});
