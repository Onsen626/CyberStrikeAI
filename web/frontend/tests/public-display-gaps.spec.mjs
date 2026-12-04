import { expect, label, test, visit } from './fixtures.mjs';

const stats = '/api/vulnerabilities/stats';
const summary = '/api/projects/dashboard-summary';
test.use({ appPermissions: ['auth:self', 'dashboard:read', 'project:read'] });
test.afterEach(({ mockApi }) => {
    expect(mockApi.requests.every(request => request.method === 'GET')).toBe(true);
});

async function chooseWithKeyboard(page, selector, name) {
    await selector.press('Enter');
    const option = page.getByRole('option').filter({ hasText: name });
    await expect(option).toBeVisible();
    const id = await option.getAttribute('id');
    for (let i = 0; i < 6 && await selector.getAttribute('aria-activedescendant') !== id; i++) {
        await page.keyboard.press('ArrowDown');
    }
    await expect(selector).toHaveAttribute('aria-activedescendant', id);
    await page.keyboard.press('Enter');
    await expect(selector).toBeFocused();
    await expect(selector).toContainText(name);
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test.describe(width + ' ' + theme, () => {
        test.use({ viewport: { width, height: 900 }, colorScheme: theme });

        test('chart status filter names its field and preserves unrelated URL parameters', async ({ page, mockApi }) => {
            const main = await visit(page, 'dashboard?book=atlas&risk_status=open');
            const select = main.locator('.dashboard-vulnerability-card').getByRole('combobox');
            await expect(select).toContainText('待处理');
            await expect(select).toHaveAccessibleName(label('dashboard.statusFilter'), { timeout: 1500 });
            const reads = mockApi.calls('GET', stats).length;
            await chooseWithKeyboard(page, select, '已确认');
            await expect(page).toHaveURL(/book=atlas&risk_status=confirmed$/);
            await expect.poll(() => mockApi.calls('GET', stats).slice(reads).map(r => r.query)).toEqual(['?status=confirmed']);
            await chooseWithKeyboard(page, select, '全部状态');
            await expect(page).toHaveURL(/#\/dashboard\?book=atlas$/);
            expect(mockApi.calls('GET', stats).length).toBe(reads + 1);
        });

        test('source notices distinguish partial and complete failure and disappear after recovery', async ({ page, mockApi }) => {
            mockApi.fail('GET', summary);
            const main = await visit(page, 'dashboard');
            const notice = main.getByRole('alert').filter({ hasText: '部分数据不可用' });
            await expect(notice).toContainText('1 项数据源未能加载');
            await expect(notice.getByRole('button')).toHaveCount(0);
            const sources = [...new Set(mockApi.requests.map(r => r.path))].filter(path =>
                !['/api/auth/validate', '/api/notifications/summary'].includes(path));
            for (const path of sources) mockApi.fail('GET', path);
            const refresh = main.getByRole('button', { name: label('common.refresh'), exact: true }).first();
            await refresh.press('Enter');
            await expect(main.getByRole('alert').filter({ hasText: '本次未能取得仪表盘数据' })).toContainText('数据暂不可用');
            await expect(notice).toHaveCount(0);
            for (const path of sources) mockApi.restore('GET', path);
            await refresh.press('Enter');
            await expect(main.getByRole('alert').filter({ hasText: /部分数据不可用|数据暂不可用/ })).toHaveCount(0);
        });

        test('project fact board distinguishes pending, unavailable and empty reads', async ({ page, mockApi }) => {
            mockApi.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
            let release;
            const pending = new Promise(resolve => { release = resolve; });
            mockApi.respond('GET', summary, async () => {
                await pending;
                return { status: 503, json: { error: '图书目录暂不可用' } };
            });
            await page.goto('/static/app/#/projects');
            const card = page.locator('.cs-section-card').filter({ has: page.getByText(label('projects.sharedFactBoard'), { exact: true }) });
            const message = card.getByRole('status');
            try {
                await expect(card).toBeVisible();
                await expect(message).toHaveText(label('common.loading'), { timeout: 1500 });
                await expect(card.getByText(label('projects.noFacts'), { exact: true })).toHaveCount(0);
            } finally { release(); }
            await expect(message).toHaveText(label('common.loadFailed'));
            mockApi.respond('GET', summary, { json: { recent_facts: [] } });
            await page.getByRole('button', { name: label('common.refresh'), exact: true }).first().press('Enter');
            await expect(message).toHaveText(label('projects.noFacts'));
            await expect(card.getByRole('button')).toHaveCount(0);
            expect(mockApi.calls('GET', summary).every(call => call.query === '?fact_limit=6')).toBe(true);
        });
    });
}
