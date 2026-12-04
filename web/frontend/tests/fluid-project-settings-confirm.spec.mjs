import { expect, label, test, visit, UI_PERMISSIONS, PROJECT } from './fixtures.mjs';

test.use({ appPermissions: [...UI_PERMISSIONS, 'project:delete'] });

async function settings(page) {
    const main = await visit(page, 'projects');
    await main.getByRole('tab', { name: label('projects.tabSettings'), exact: true }).click();
    return main.locator('.project-danger-zone');
}

for (const [action, description] of [
    ['projects.archiveProject', 'projects.confirmArchiveProject'],
    ['projects.deleteProject', 'projects.confirmDeleteProject'],
]) {
    test(action + ': project settings explains the consequence and returns keyboard focus on cancel', async ({ page, mockApi }) => {
        const panel = await settings(page);
        const trigger = panel.getByRole('button', { name: label(action), exact: true });
        await trigger.press('Enter');
        const dialog = page.getByRole('dialog', { name: label(action), exact: true });
        await expect(dialog).toHaveAccessibleDescription(label(description));
        await dialog.getByRole('button', { name: label('common.cancel'), exact: true }).press('Enter');
        await expect(dialog).toHaveCount(0);
        await expect(trigger).toBeFocused();
        expect(mockApi.writes()).toEqual([]);
    });
}

test('project settings waits for one archive response and preserves its status field', async ({ page, mockApi }) => {
    const path = '/api/projects/' + PROJECT.id;
    let finish;
    const response = new Promise(resolve => { finish = resolve; });
    mockApi.respond('PUT', path, async () => { await response; return { json: {} }; });
    const panel = await settings(page);
    await panel.getByRole('button', { name: label('projects.archiveProject'), exact: true }).click();
    const dialog = page.getByRole('dialog');
    const submit = dialog.getByRole('button', { name: label('common.confirm'), exact: true });
    try {
        await submit.click();
        await expect(submit).toBeDisabled();
        await page.keyboard.press('Enter');
        expect(mockApi.calls('PUT', path).map(call => call.body)).toEqual([{ status: 'archived' }]);
    } finally { finish(); }
    await expect(dialog).toHaveCount(0);
});
