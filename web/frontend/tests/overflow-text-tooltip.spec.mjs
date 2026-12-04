import { expect, test, visit } from './fixtures.mjs';

async function allowFixtureReads(page, mockApi, endpoint) {
    const allowed = ['/api/auth/validate', '/api/notifications/summary', endpoint];
    await page.route('**/api/**', route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (request.method() === 'GET' && allowed.includes(path)) return route.fallback();
        mockApi.unexpected.push(request.method() + ' ' + path);
        return route.abort('blockedbyclient');
    });
}

async function checkTooltip(page, clipped, short, bubble, fullText, focused) {
    const overflows = el => el.scrollWidth > el.clientWidth;
    await expect.poll(() => clipped.evaluate(overflows)).toBe(true);
    await expect.poll(() => short.evaluate(overflows)).toBe(false);
    await expect(clipped).not.toHaveAttribute('aria-describedby', /\S/);
    await clipped.hover();

    // Observe the actual rendered portal before checking the accessibility lookup.
    await expect(bubble).toBeVisible();
    await expect(bubble).toHaveText(fullText);
    const semanticNode = await bubble.evaluate(el => {
        const node = el.closest('[role="tooltip"]') || el.querySelector('[role="tooltip"]');
        return { role: node?.getAttribute('role') ?? null, id: node?.id ?? null };
    });
    const reference = await clipped.getAttribute('aria-describedby');
    console.log('Opened overflow text', JSON.stringify({ popupVisible: true, ...semanticNode, reference }));
    expect.soft(semanticNode.role).toBe('tooltip');
    expect.soft(semanticNode.id ?? '').toMatch(/\S/);
    expect.soft(reference ?? '').toMatch(/\S/);
    expect.soft(reference).toBe(semanticNode.id);
    await expect.soft(page.getByRole('tooltip').filter({ hasText: fullText })).toBeVisible({ timeout: 1000 });
    await expect.soft(clipped).toHaveAccessibleDescription(fullText, { timeout: 1000 });
    const box = await bubble.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
    await expect(focused).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(bubble).toBeHidden();
    await expect(clipped).not.toHaveAttribute('aria-describedby', /\S/);
    await expect(focused).toBeFocused();
    await short.hover();
    // Leave enough time for the shared hover delay to elapse.
    await page.waitForTimeout(350);
    await expect(bubble).toBeHidden();
    await expect(short).not.toHaveAttribute('aria-describedby', /\S/);
    await clipped.hover();
    await expect(bubble).toBeVisible();
    await short.hover();
    await expect(bubble).toBeHidden();
    await expect(clipped).not.toHaveAttribute('aria-describedby', /\S/);
}

test.describe('retrieval history', () => {
    test.use({ appPermissions: ['auth:self', 'knowledge:read'] });
    test('the visible conversation tooltip describes its own trigger', async ({ page, mockApi }) => {
        const endpoint = '/api/knowledge/retrieval-logs';
        await allowFixtureReads(page, mockApi, endpoint);
        const longId = 'reading-group-' + 'spring-'.repeat(25) + 'poetry';
        mockApi.respond('GET', endpoint, { json: { logs: [
            { id: 'poetry', query: '虚构馆藏诗选', conversationId: longId },
            { id: 'prose', query: '虚构馆藏散文', conversationId: 'autumn' }
        ] } });
        const main = await visit(page, 'knowledge-retrieval-logs');
        const table = main.getByRole('table', { name: '检索记录' });
        // Width-constrain the same fixture as the existing history tooltip regression.
        await table.evaluate(el => { el.style.tableLayout = 'fixed'; el.style.width = '900px'; });
        const clipped = table.getByText(longId, { exact: true });
        const row = table.getByRole('row').filter({ hasText: longId });
        await row.getByRole('button', { name: '虚构馆藏诗选' }).focus();
        await page.keyboard.press('Tab');
        const details = row.getByRole('button', { name: '详情' });
        await expect(details).toBeFocused();
        await checkTooltip(page, clipped, table.getByText('autumn', { exact: true }),
            page.locator('.retrieval-history-tooltip'), longId, details);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
    });
});

test.describe('attachment list', () => {
    test.use({ appPermissions: ['auth:self', 'files:read'] });
    test('the visible conversation tooltip is linked and leaves the narrow row tab order unchanged', async ({ page, mockApi }) => {
        const endpoint = '/api/chat-uploads';
        await allowFixtureReads(page, mockApi, endpoint);
        await page.setViewportSize({ width: 390, height: 900 });
        const longTitle = '春季读书会：' + '江南书目与地方志的阅读笔记。'.repeat(8);
        mockApi.respond('GET', endpoint, { json: { files: [
            { name: '馆藏书目.txt', relativePath: 'reading/library.txt', conversationTitle: longTitle },
            { name: '目录.txt', relativePath: 'reading/index.txt', conversationTitle: '古籍目录' }
        ], total: 2 } });
        const main = await visit(page, 'chat-files');
        const table = main.getByRole('table');
        await table.evaluate(el => { el.style.tableLayout = 'fixed'; el.style.width = '1100px'; });
        const row = table.getByRole('row').filter({ hasText: '馆藏书目.txt' });
        await row.getByRole('button', { name: '馆藏书目.txt' }).focus();
        await page.keyboard.press('Tab');
        const preview = row.getByRole('button', { name: '预览' });
        await expect(preview).toBeFocused();
        const title = row.getByText(longTitle, { exact: true });
        const bubble = page.locator('.chat-files-title-tip');
        await checkTooltip(page, title, table.getByText('古籍目录', { exact: true }), bubble, longTitle, preview);
        await title.hover();
        await expect(bubble).toBeVisible();
        await table.evaluate(el => { el.style.tableLayout = ''; el.style.width = ''; });
        await expect.poll(() => title.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        await expect(bubble).toBeHidden();
        await expect(title).not.toHaveAttribute('aria-describedby', /\S/);
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
    });
});
