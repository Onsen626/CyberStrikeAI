import { expect, test, visit, paginationLabel } from './fixtures.mjs';

async function openDirectory(page) {
    await visit(page, 'knowledge-management');
    await page.evaluate(async () => {
        const host = document.createElement('section');
        host.setAttribute('aria-label', '目录测试');
        document.body.append(host);
        const { mount } = await import('/static/app/tests/fixtures/fluid-directory.jsx');
        mount(host);
    });
    return page.getByRole('region', { name: '目录测试' });
}

test('directory skeletons, refresh and empty results preserve selection and read-only rows', async ({ page, mockApi }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const scope = await openDirectory(page);
    const table = scope.getByRole('table');
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.getByRole('row')).toHaveCount(1);
    const skeleton = table.locator('tbody [data-slot="skeleton"]').first();
    await expect(skeleton).toBeVisible();
    await expect(skeleton).toHaveCSS('animation-name', 'none');
    await expect(table.getByText('目录为空')).toHaveCount(0);
    await scope.getByRole('button', { name: 'ready' }).click();
    const first = table.getByRole('checkbox', { name: '目录条目 1', exact: true });
    const second = table.getByRole('checkbox', { name: '目录条目 2', exact: true });
    await first.check();
    await scope.getByRole('button', { name: 'refresh' }).click();
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.getByText('目录条目 1', { exact: true })).toBeVisible();
    await expect(first).toBeChecked();
    await expect(first).toBeDisabled();
    await expect(table.getByRole('columnheader').getByRole('checkbox')).toBeDisabled();
    await expect(scope.locator('.cs-table-refresh-cover [data-slot="skeleton"]')).toBeVisible();
    await scope.getByRole('button', { name: 'ready' }).click();
    await expect(first).toBeEnabled();
    await expect(second).toBeDisabled();
    await scope.getByRole('button', { name: 'empty' }).click();
    await expect(table).toHaveAttribute('aria-busy', 'false');
    await expect(table.getByText('目录为空')).toBeVisible();
    expect(mockApi.writes()).toEqual([]);
});

test('directory pager jumps across 25 local pages and keeps the same record on page size change', async ({ page, mockApi }) => {
    const scope = await openDirectory(page);
    await scope.getByRole('button', { name: 'ready' }).click();
    const table = scope.getByRole('table');
    await expect(scope.getByRole('button', { name: paginationLabel('page', 25), exact: true })).toBeVisible();
    await expect(scope.getByRole('button', { name: paginationLabel('page', 19), exact: true })).toHaveCount(0);
    const jump = scope.getByRole('spinbutton', { name: /跳至/ });
    await jump.fill('19');
    await jump.press('Enter');
    await expect(table.getByText('目录条目 181', { exact: true })).toBeVisible();
    await scope.getByRole('combobox').click();
    await page.getByRole('option').filter({ hasText: /20$/ }).click();
    await expect(scope.getByRole('button', { name: paginationLabel('page', 10), exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(table.getByText('目录条目 181', { exact: true })).toBeVisible();
    await expect(table.getByRole('row')).toHaveCount(21);
    expect(mockApi.writes()).toEqual([]);
});
