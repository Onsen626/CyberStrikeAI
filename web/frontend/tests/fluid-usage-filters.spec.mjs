import { visitSectionFixture } from './retired-section.mjs';
import { test, expect, label, UI_PERMISSIONS } from './fixtures.mjs';

const overall = '/api/usage/tokens';
const list = '/api/conversations';
const scoped = list + '/book-notes/token-usage';
const recent = Array.from({ length: 14 }, (_, i) => ({ id: 'book-' + i, source: '阅读笔记 ' + (i + 1) }));
const latest = (api, url) => Object.fromEntries(new URLSearchParams(api.calls('GET', url).at(-1)?.query));
const pickerName = label('tokenUsageUI.selectConversation','搜索并选择会话');
test.beforeEach(async ({ page, mockApi }) => {
    await page.route('**/*', route => {
        if (route.request().method() === 'GET') return route.fallback();
        mockApi.unexpected.push('Blocked ' + route.request().method());
        return route.abort();
    });
    mockApi.respond('GET', overall, { json: { recent, summary: { totalTokens: 14 } } });
    mockApi.respond('GET', list, { json: { conversations: [{ id: 'book-notes', title: '图书阅读笔记' }] } });
    mockApi.respond('GET', scoped, { json: { summary: { totalTokens: 3 } } });
});

for (const theme of ['light', 'dark']) test(theme + ': filters, scopes and local pages', async ({ page, mockApi }) => {
    await page.emulateMedia({ colorScheme: theme });
    const main = await visitSectionFixture(page, 'token-usage');
    const bar = main.locator('.settings-token-filters');
    const days = bar.getByRole('combobox', { name: label('settings.usageDays', '时间范围') });
    const limit = bar.getByRole('combobox', { name: label('tokenUsageUI.recentTitle','最近记录') });
    const project = bar.getByPlaceholder(label('settingsDisplay.projectIdOptional', '项目 ID（可选）'));
    const picker = bar.getByRole('combobox', { name: pickerName });
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    await expect.poll(() => latest(mockApi, overall)).toEqual({ days: '7', limit: '20' });
    await expect(main.getByRole('cell', { name: '阅读笔记 1', exact: true })).toBeVisible();
    const requests = mockApi.calls('GET', overall).length;
    await main.getByRole('button', { name: 'Page 2' }).click();
    await expect(main.getByRole('cell', { name: '阅读笔记 11', exact: true })).toBeVisible();
    expect(mockApi.calls('GET', overall)).toHaveLength(requests);
    await days.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('option')).toHaveCount(4);
    await page.keyboard.press('Escape');
    await expect(days).toBeFocused();
    await days.click();
    await page.getByRole('option', { name: /30 天$/ }).click();
    await limit.click();
    await page.getByRole('option', { name: /50/ }).click();
    await project.fill('草稿');
    await project.fill(' 图书目录 ');
    await expect.poll(() => latest(mockApi, overall)).toEqual({ days: '30', limit: '50', project_id: '图书目录' });
    expect(mockApi.calls('GET', overall).some(call => new URLSearchParams(call.query).get('project_id') === '草稿')).toBe(false);
    await project.hover();
    await bar.locator('.semi-input-clearbtn, .usage-project-clear').click();
    await expect.poll(() => latest(mockApi, overall)).toEqual({ days: '30', limit: '50' });
    expect(mockApi.calls('GET', list)).toHaveLength(0);
    await picker.click();
    await page.keyboard.insertText(' 图书 ');
    await expect.poll(() => latest(mockApi, list)).toEqual({ search: '图书', limit: '50' });
    await page.getByRole('option', { name: /图书阅读笔记/ }).click();
    await expect.poll(() => latest(mockApi, scoped)).toEqual({ days: '365', limit: '50' });
    await expect(project).toHaveCount(0);
    await picker.hover();
    await bar.getByRole('button', { name: label('assets.clearSelection', '清除选择'), exact: true }).click();
    await expect(project).toBeVisible();
    await expect(days).toContainText('30');
    const before = mockApi.calls('GET', overall).length;
    await bar.getByRole('button', { name: label('common.refresh','刷新') }).press('Enter');
    await expect.poll(() => mockApi.calls('GET', overall).length).toBe(before + 1);
    expect(mockApi.calls('GET', list + '/book-notes')).toHaveLength(0);
});

for (const permissions of [[], ['chat:read'], ['dashboard:read']]) test.describe('permissions: ' + permissions.join(','), () => {
    test.use({ appPermissions: UI_PERMISSIONS.filter(p => !['chat:read','dashboard:read'].includes(p) || permissions.includes(p)) });
    test('limits filters and queries', async ({ page, mockApi }) => {
        const main = await visitSectionFixture(page, 'token-usage');
        const bar = main.locator('.settings-token-filters');
        if (!permissions.length) {
            await expect(main.getByText(/dashboard:read/).first()).toBeVisible();
            await expect(bar).toHaveCount(0);
        } else {
            await expect(bar).toBeVisible();
            await expect(bar.getByRole('combobox', { name: pickerName })).toHaveCount(Number(permissions.includes('chat:read')));
            const refresh = bar.getByRole('button', { name: label('common.refresh','刷新') });
            if (permissions.includes('chat:read')) await expect(refresh).toBeDisabled();
            else await expect(refresh).toBeEnabled();
        }
        expect(mockApi.calls('GET', overall).length > 0).toBe(permissions.includes('dashboard:read'));
        expect(mockApi.calls('GET', list)).toHaveLength(0);
    });
});
