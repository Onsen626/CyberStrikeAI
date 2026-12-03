import { test, expect, visit } from './fixtures.mjs';

async function directory(page) {
    await visit(page, 'knowledge-management');
    await page.evaluate(async () => {
        const host = document.createElement('div');
        document.body.append(host);
        const { mount } = await import('/static/app/tests/fixtures/fluid-pagination.jsx');
        mount(host);
    });
    return page.getByRole('region', { name: '目录分页测试' });
}

for (const theme of ['light', 'dark']) {
    test(theme + ': keyboard can select the last omitted page without loading every option', async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
        const scope = await directory(page);
        const more = scope.getByRole('button', { name: 'More' });
        await more.press('Enter', { timeout: 3500 });
        const list = page.getByRole('listbox', { name: 'More' });
        await expect(list).toBeFocused();
        await expect(list).toHaveCSS('background-color', theme === 'dark' ? 'rgb(23, 23, 23)' : 'rgb(250, 250, 250)');
        await list.press('Escape');
        await expect(more).toBeFocused();
        await more.press('Enter');
        await list.press('End');
        await expect(list.getByRole('option', { name: '9998', exact: true })).toBeVisible();
        expect(await list.getByRole('option').count()).toBeLessThan(20);
        await list.press('Enter');
        await expect(scope.getByText('目录条目 99971')).toBeVisible();
        const current = scope.getByRole('button', { name: 'Page 9998' });
        await expect(current).toHaveAttribute('aria-current', 'page');
        await expect(current).toBeFocused();
    });
}

test('hover menu scrolls to a distant page; blur clamps jump and shrinking the size retains the record', async ({ page }) => {
    const scope = await directory(page);
    await expect(scope.getByText('总页数：10000')).toBeVisible();
    await scope.getByRole('button', { name: 'More' }).hover();
    const list = page.getByRole('listbox', { name: 'More' });
    await expect(list).toBeVisible();
    await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
    await list.getByRole('option', { name: '9998', exact: true }).click();
    await expect(scope.getByText('目录条目 99971')).toBeVisible();
    const jump = scope.getByRole('spinbutton', { name: /跳至/ });
    await jump.fill('11000');
    await jump.press('Tab');
    await expect(scope.getByRole('button', { name: 'Next' })).toBeDisabled();
    await expect(scope.getByText('目录条目 99991')).toBeVisible();
    for (const [size, expected] of [[20, '目录条目 99981'], [10, '目录条目 99981']]) {
        const select = scope.getByRole('combobox');
        await expect(select).toHaveAttribute('aria-expanded', 'false');
        await select.press('Enter');
        await page.getByRole('option', { name: '每页条数：' + size, exact: true }).click();
        await expect(scope.getByText(expected)).toBeVisible();
    }
    await expect(scope.getByRole('button', { name: 'Page 9999' })).toHaveAttribute('aria-current', 'page');
    await jump.fill('0');
    await jump.press('Enter');
    await expect(scope.getByRole('button', { name: 'Previous' })).toBeDisabled();
});

test('controlled knowledge page resets to the first record and hides the optional jump input', async ({ page }) => {
    await directory(page);
    const scope = page.getByRole('region', { name: '知识分页测试' });
    await expect(scope.getByText('知识条目 31')).toBeVisible();
    await expect(scope.getByText('总页数：10')).toBeVisible();
    await expect(scope.getByRole('spinbutton')).toHaveCount(0);
    const select = scope.getByRole('combobox');
    await expect(select).toContainText('每页条数：10');
    await select.click();
    await page.getByRole('option', { name: '每页条数：20', exact: true }).click();
    await expect(scope.getByText('知识条目 1', { exact: true })).toBeVisible();
    await expect(scope.getByText('总页数：5')).toBeVisible();
    await expect(scope.getByRole('button', { name: 'More' })).toHaveCount(0);
});
