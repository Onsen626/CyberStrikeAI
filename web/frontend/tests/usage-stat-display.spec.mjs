import { visitSectionFixture } from './retired-section.mjs';
import { expect, test, UI_PERMISSIONS } from './fixtures.mjs';

const readingId = 'book-catalog-spring-volume-12';
const stats = {
    today: { totalTokens: 1234, modelCalls: 2, cachedTokens: 3, promptTokens: 4 },
    byDay: [{ key: '春季卷', label: '春季阅读' }, { key: '冬季阅读' }, { key: '' }],
    byModel: [{ key: '阅读书目' }],
    recent: [{ id: 'book-1', model: '春季卷', conversationId: readingId }, { id: 'book-2', model: '冬季卷' }]
};
const usagePath = '/api/usage/tokens';
test.beforeEach(async ({ page, mockApi }) => {
    await page.route('**/*', route => {
        if (route.request().method() === 'GET') return route.fallback();
        mockApi.unexpected.push('Blocked ' + route.request().method());
        return route.abort();
    });
    mockApi.respond('GET', usagePath, { json: stats });
});
test.afterEach(async ({ mockApi }) => {
    expect(mockApi.writes()).toEqual([]);
    expect(mockApi.requests.some(r => r.path.startsWith('/api/conversations'))).toBe(false);
});

for (const width of [390, 1440]) for (const theme of ['light', 'dark']) {
    test(width + ' ' + theme + ': reading totals, labels and abbreviated IDs', async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        const main = await visitSectionFixture(page, 'token-usage');
        const tags = main.locator('.cs-stat-grid + .semi-space').locator('.semi-tag, .usage-summary-badge');
        await expect(tags).toHaveText(['今日 1,234 tokens','今日 2 次模型调用','今日缓存命中 75.0%']);
        const metrics = await tags.evaluateAll(nodes => nodes.map(n => {
            const s = getComputedStyle(n), r = n.getBoundingClientRect(), origin = nodes[0].getBoundingClientRect();
            return [s.color, s.backgroundColor, s.fontSize, s.lineHeight, r.width, r.height, r.x - origin.x, r.y - origin.y];
        }));
        const colors = theme === 'dark' ? [
            ['rgb(196, 167, 255)', 'rgba(124, 58, 237, 0.15)'],
            ['rgb(230, 232, 234)', 'rgba(136, 141, 146, 0.15)'],
            ['rgb(208, 240, 209)', 'rgba(93, 194, 100, 0.15)']
        ] : [
            ['rgb(105, 65, 198)', 'rgba(124, 58, 237, 0.15)'],
            ['rgb(46, 50, 56)', 'rgba(107, 112, 117, 0.15)'],
            ['rgb(27, 89, 36)', 'rgba(59, 179, 70, 0.15)']
        ];
        expect(metrics.map(m => m.slice(0, 4))).toEqual(colors.map(c => [...c, '12px', '16px']));
        expect(metrics.map(m => m[5])).toEqual([20, 20, 20]);
        expect(metrics.map(m => m[7])).toEqual([0, 0, width === 390 ? 28 : 0]);
        expect(metrics[1][6] - metrics[0][4]).toBe(8);
        expect(metrics[2][6]).toBe(width === 390 ? 0 : metrics[1][6] + metrics[1][4] + 8);
        const daily = main.getByRole('table', { name: '每日用量' });
        await expect(daily.locator('tbody tr td:first-child')).toHaveText(['春季阅读', '冬季阅读', '—']);
        await expect(main.getByRole('table', { name: '按模型' }).getByRole('cell', { name: '阅读书目' })).toBeVisible();
        const recent = main.getByRole('table', { name: '最近记录' });
        await expect(recent.locator('tbody tr td:last-child')).toHaveText([readingId.slice(0, 18) + '…', '—']);
        const textStyles = await Promise.all([daily.getByText('春季阅读'), recent.getByText(readingId.slice(0,18) + '…')].map(
            locator => locator.evaluate(n => { const s = getComputedStyle(n); return [s.color,s.fontSize,s.lineHeight,s.fontWeight]; })
        ));
        expect(textStyles).toEqual([
            [theme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(24, 23, 27)', '14px', '20px', '600'],
            [theme === 'dark' ? 'rgb(161, 161, 170)' : 'rgb(89, 86, 96)', '14px', '20px', '400']
        ]);
        expect(mockApi.calls('GET', usagePath).length).toBeGreaterThan(0);
    });
}

test('empty daily summary retains zeros and the missing-rate marker', async ({ page, mockApi }) => {
    mockApi.respond('GET', usagePath, { json: {} });
    const main = await visitSectionFixture(page, 'token-usage');
    await expect(main.locator('.cs-stat-grid + .semi-space').locator('.semi-tag, .usage-summary-badge'))
        .toHaveText(['今日 0 tokens', '今日 0 次模型调用', '今日缓存命中 —']);
});

test.describe('no usage read permission', () => {
    test.use({ appPermissions: UI_PERMISSIONS.filter(p => !['chat:read','dashboard:read'].includes(p)) });
    test('shows permission notice without requesting records', async ({ page, mockApi }) => {
        const main = await visitSectionFixture(page, 'token-usage');
        await expect(main.getByText(/dashboard:read/)).toBeVisible();
        await expect(main.getByRole('table')).toHaveCount(0);
        await expect(main.getByText(/今日/)).toHaveCount(0);
        expect(mockApi.calls('GET', usagePath)).toHaveLength(0);
    });
});
