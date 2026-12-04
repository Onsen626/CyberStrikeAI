import { visitSectionFixture } from './retired-section.mjs';
import { CONVERSATION, UI_PERMISSIONS, VULNERABILITY, expect, label, screenshot, test, visit } from './fixtures.mjs';
import { openHistoryDrawer } from './chat-history-helpers.mjs';

for (const theme of ['light', 'dark']) test.describe(theme, () => {
    test.use({ colorScheme: theme, reducedMotion: 'reduce', appPermissions: [...UI_PERMISSIONS, 'config:write'] });
    const dark = theme === 'dark';
    const selected = dark ? 'rgb(58, 58, 68)' : 'rgb(228, 228, 231)';
    const hover = dark ? 'rgb(68, 68, 79)' : 'rgb(222, 220, 227)';
    const active = dark ? 'rgb(77, 77, 89)' : 'rgb(212, 210, 218)';
    const switchOn = dark ? selected : active;
    const mark = dark ? 'rgb(255, 255, 255)' : 'rgb(24, 23, 27)';
    const focus = dark ? 'rgb(192, 192, 200)' : 'rgb(63, 63, 70)';
    test('selected controls, action colors and keyboard focus', async ({ page }, info) => {
        await visit(page, 'dashboard');
        await page.evaluate(async () => {
            const { mount } = await import('/static/app/tests/fixtures/selection-controls.jsx');
            const host = document.createElement('div');
            document.querySelector('main').prepend(host);
            mount(host);
        });
        const sample = page.getByRole('region', {name:'选中状态示例'});
        const actions = sample.getByTestId('action-samples').locator('button:not([data-checked]), button[data-checked] > span');
        await expect(actions).toHaveCount(4);
        for (const action of await actions.all()) {
            await expect(action).toHaveCSS('color', dark ? mark : 'rgb(102, 1, 229)');
        }
        const segment = sample.locator('.semi-radio-addon-buttonRadio-checked');
        await expect(segment).toHaveCSS('color', dark ? mark : 'rgb(102, 1, 229)');
        await expect(segment).toHaveCSS('border-color', selected);
        if (dark) await screenshot(page, info, 'segmented-selection');
        const checks = sample.locator('.semi-checkbox-inner-display, .semi-radio-inner-display');
        await expect(checks).toHaveCount(3);
        for (const control of await checks.all()) {
            await expect(control).toHaveCSS('background-color', selected);
            await expect(control).toHaveCSS('color', mark);
        }
        const checkbox = sample.locator('.semi-checkbox').first();
        await checkbox.hover();
        await expect(checks.first()).toHaveCSS('background-color', hover);
        await expect(checks.first()).toHaveCSS('color', mark);
        await page.mouse.down();
        await expect(checks.first()).toHaveCSS('background-color', active);
        await expect(checks.first()).toHaveCSS('color', mark);
        await page.mouse.up();
        await expect(sample.locator('.semi-switch')).toHaveCSS('background-color', switchOn);
        const banner = sample.locator('.semi-banner-info');
        await expect(banner).toHaveCSS('background-color', dark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.04)');
        await expect(banner).toHaveCSS('border-color', dark ? selected : hover);
        await expect(banner.locator('.semi-banner-icon')).toHaveCSS('color', dark ? 'rgb(161, 161, 170)' : 'rgb(89, 86, 96)');
        await expect(sample.getByRole('link')).toHaveCSS('color', dark ? 'rgb(167, 101, 247)' : 'rgb(102, 1, 229)');
        const button = sample.getByRole('button', {name:'查看记录'});
        await expect(button).toHaveCSS('background-color', 'rgb(124, 58, 237)');
        await sample.getByRole('textbox').focus();
        await expect(sample.locator('.semi-input-wrapper')).toHaveCSS('border-color', focus);
        await screenshot(page, info, 'input-focus');
        await page.keyboard.press('Tab');
        await expect(sample.getByRole('radio', {name:'馆藏记录'})).toBeFocused();
        await expect(sample.locator('.semi-radio-inner-display').first()).toHaveCSS('outline-color', focus);
        await screenshot(page, info, 'radio-focus');
        await page.keyboard.press('Tab');
        await expect(button).toBeFocused();
        await expect(button).toHaveCSS('outline-color', focus);
        await screenshot(page, info, 'button-focus');

        const settings = await visit(page, 'settings?section=basic');
        const directory = settings.getByRole('tablist');
        const basic = directory.getByRole('tab', {name:label('settings.nav.basic'), exact:true});
        const models = directory.getByRole('tab', {name:label('settings.nav.models', '模型与工具'), exact:true});
        const fill = dark ? 'rgb(47, 45, 54)' : 'rgb(233, 231, 238)';
        await expect(basic).toHaveCSS('background-color', fill);
        await basic.press('ArrowDown');
        await expect(models).toBeFocused();
        await expect(models).toHaveCSS('outline-style', 'solid');
        await expect(models).toHaveCSS('outline-color', focus);
        await expect(basic).toHaveAttribute('aria-selected', 'true');
        await screenshot(page, info, 'settings-directory-focus');
        await models.press('Enter');
        await expect(models).toHaveAttribute('aria-selected', 'true');
        await expect(models).toHaveCSS('background-color', fill);
        await expect(basic).toHaveAttribute('aria-selected', 'false');
        await expect(page).toHaveURL(/section=models$/);
    });
    test('selected records and settings using mock data', async ({ page, mockApi }, info) => {
        const tasks = await visit(page, 'deep-assessments');
        if (dark) await screenshot(page, info, 'task-toolbar');
        await tasks.getByRole('button', {name:'新建任务'}).click();
        await expect(page.getByRole('dialog').getByRole('textbox', {name:'任务名称'})).toBeVisible();
        await screenshot(page, info, 'new-task-drawer');
        await visit(page, 'chat?conversation=' + CONVERSATION.id);
        await openHistoryDrawer(page);
        if (dark) {
            await expect(page.locator('.chat-conv-item.is-active .chat-conv-title')).toHaveCSS('color', mark);
            await screenshot(page, info, 'history-refresh');
        }
        await expect(page.locator('.chat-conv-item.is-active')).toHaveCSS('background-color', selected);
        await screenshot(page, info, 'chat-selection');
        const list = await visit(page, 'vulnerabilities');
        await list.getByRole('checkbox', {name:VULNERABILITY.title, exact:true}).click();
        await expect(list.locator('[data-slot="selection-fill"]').first()).toHaveCSS('background-color', selected);
        await screenshot(page, info, 'vulnerability-selection');
        mockApi.respond('GET', '/api/storage/meta', {json:{auto_clean:true, interval_minutes:30, categories:[]}});
        mockApi.respond('GET', '/api/storage/status', {json:{categories:[]}});
        const settings = await visitSectionFixture(page, 'storage');
        const control = settings.getByRole('switch', {name:label('settingsStorage.autoClean'), exact:true});
        await expect(control).toBeChecked();
        await expect(control).toHaveCSS('background-color', switchOn);
        await screenshot(page, info, 'settings-switch');
        expect(mockApi.writes()).toEqual([]);
    });
});
