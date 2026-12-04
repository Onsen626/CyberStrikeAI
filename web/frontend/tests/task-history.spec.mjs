import { test, expect, visit, screenshot, ASSESSMENT, READ_PERMISSIONS } from './fixtures.mjs';

test('history identifies each record by name and state and opens its existing detail', async ({ page, mockApi }, info) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    const states = [['completed', '已完成'], ['running', '执行中'], ['failed', '失败']];
    const records = states.map(([status], i) => ({ ...ASSESSMENT, id: 'history-' + i, status, name: '馆藏核对 ' + i }));
    mockApi.respond('GET', '/api/deep-assessments', { json: { tasks: records } });
    for (const task of records) mockApi.respond('GET', '/api/deep-assessments/' + task.id, { json: { task } });
    mockApi.respond('GET', '/api/deep-assessments/history-0/events', { json: { events: [] } });
    const main = await visit(page, 'deep-assessments');
    await expect(main.getByRole('heading', { name: '任务', exact: true })).toBeVisible();
    for (const [i, task] of records.entries()) {
        const row = main.getByRole('row').filter({ hasText: task.name });
        await expect(row).toContainText(states[i][1]);
    }
    await screenshot(page, info, 'task-history-desktop');
    await page.setViewportSize({ width: 390, height: 844 });
    const first = main.getByRole('row').filter({ hasText: records[0].name });
    await expect(first.getByRole('button', { name: records[0].name })).toBeInViewport();
    expect(await main.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await screenshot(page, info, 'task-history-mobile');
    await main.getByRole('button', { name: records[0].name, exact: true }).click();
    await expect(page).toHaveURL(/id=history-0&tab=overview$/);
    expect(mockApi.writes()).toEqual([]);
});

test.describe('read-only task history', () => {
    test.use({ appPermissions: READ_PERMISSIONS, viewport: { width: 390, height: 844 } });
    test('empty history explains the absence of records without offering write access', async ({ page, mockApi }) => {
        mockApi.respond('GET', '/api/deep-assessments', { json: { tasks: [], has_more: false } });
        const main = await visit(page, 'deep-assessments');
        await expect(main.getByText('暂无任务记录')).toBeVisible();
        await expect(main.getByRole('button', { name: '新建任务' })).toBeDisabled();
        expect(mockApi.writes()).toEqual([]);
    });
});

test('new task groups the original draft fields and preserves the request and destination', async ({ page, mockApi }, info) => {
    mockApi.respond('POST', '/api/deep-assessments', { json: { task: ASSESSMENT } });
    mockApi.respond('GET', `/api/deep-assessments/${ASSESSMENT.id}/events`, { json: { events: [] } });
    const main = await visit(page, 'deep-assessments');
    await main.getByRole('button', { name: '新建任务' }).click();
    const drawer = page.getByRole('dialog', { name: '新建任务' });
    const description = drawer.getByRole('group', { name: '任务说明' });
    await description.getByRole('textbox', { name: '任务名称' }).fill('核对馆藏');
    await description.getByRole('textbox', { name: /目标/ }).fill('核对记录');
    await screenshot(page, info, 'new-task');
    await drawer.getByRole('button', { name: '保存草稿' }).click();
    await expect(page).toHaveURL(/id=fixture-assessment&tab=overview$/);
    expect(mockApi.writes()).toHaveLength(1);
    expect(mockApi.writes()[0]).toMatchObject({ method: 'POST', path: '/api/deep-assessments', body: {
        name: '核对馆藏', objective: '核对记录', scope: '', criteria: '', project_id: '',
        model: '', role: '', hitl_policy: '', concurrency: 2, auto_resume: true
    } });
});
