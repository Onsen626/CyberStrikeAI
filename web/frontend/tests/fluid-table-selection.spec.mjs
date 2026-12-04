import { expect, test, visit } from './fixtures.mjs';

test('table header toggles only loaded and selectable rows and reports their records', { tag: '@mobile' }, async ({ page, mockApi }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await visit(page, 'dashboard');
    await page.evaluate(async () => {
        const host = document.createElement('section');
        host.setAttribute('aria-label', '资料测试');
        document.body.appendChild(host);
        const { mountSelection } = await import('/static/app/tests/fixtures/fluid-table.jsx');
        mountSelection(host);
    });
    const scope = page.getByRole('region', { name: '资料测试' });
    const table = scope.getByRole('table', { name: '资料分页示例' });
    const header = table.getByRole('checkbox', { name: '全选本页', exact: true });
    const first = table.getByRole('checkbox', { name: '纸质笔记' });
    const second = table.getByRole('checkbox', { name: '会议纪要' });
    const unavailable = table.getByRole('checkbox', { name: '只读样本' });
    const selected = scope.getByRole('status', { name: '选中标识' });
    const records = scope.getByRole('status', { name: '选中记录' });
    const activity = scope.getByRole('status', { name: '操作记录' });
    await expect(unavailable).toBeDisabled();
    // A physical click on the disabled box must not open its containing row.
    await unavailable.click({ force: true });
    await expect(activity).toHaveText('无');
    await expect(header).not.toBeChecked();
    await first.press('Space');
    await expect(scope.locator('[data-slot=selection-fill]').first()).not.toHaveCSS('box-shadow', 'none');
    await expect(header).toHaveAttribute('aria-checked', 'mixed');
    await expect(header).toBeChecked({ indeterminate: true });
    await page.keyboard.press('Shift+Tab');
    await expect(header).toBeFocused();
    expect(await header.evaluate(node => node.matches(':focus-visible') &&
        (getComputedStyle(node).outlineStyle !== 'none' || getComputedStyle(node).boxShadow !== 'none'))).toBe(true);
    await expect(records).toHaveText('纸质笔记');
    await header.press('Space');
    await expect(header).toBeChecked();
    await expect(first).toBeChecked();
    await expect(second).toBeChecked();
    await expect(unavailable).not.toBeChecked();
    await expect(selected).toHaveText('other-page,paper-a,paper-b');
    await expect(records).toHaveText('纸质笔记,会议纪要');
    await header.press('Space');
    await expect(header).not.toBeChecked();
    await expect(header).toHaveAttribute('aria-checked', 'false');
    await expect(selected).toHaveText('other-page');
    await expect(records).toHaveText('无');
    await expect(activity).toHaveText('无');

    const scroll = scope.locator('.cs-table-scroll');
    expect(await table.evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThanOrEqual(920);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
    const action = table.getByRole('row', { name: /纸质笔记/ }).getByRole('button', { name: '查看资料' });
    await action.focus();
    await expect.poll(() => scroll.evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
    await action.press('Enter');
    await expect(activity).toHaveText('paper-a');
    expect(mockApi.writes()).toEqual([]);
});
