import { expect, label, STAMP, test, visit } from './fixtures.mjs';

const book = { id: 'library-fact-confirm', name: '城市图书馆版本目录', status: 'active' };
const detail = '/api/projects/' + book.id;
const stats = detail + '/stats';
const facts = detail + '/facts';
const endpoint = facts + '/deprecate';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects',
    '/api/projects/dashboard-summary', detail, stats, facts]);
const edition = { id: 'old-edition', fact_key: 'library.catalog.edition.older', category: 'note',
    summary: '旧版馆藏书目', confidence: 'confirmed', updated_at: STAMP };
const index = { ...edition, id: 'current-edition', fact_key: 'library.catalog.edition.current', summary: '当前馆藏书目' };
const failure = '模拟馆藏目录暂未更新';
const button = (region, name) => region.getByRole('button', { name, exact: true });
const deprecate = label('projects.deprecate', '废弃');
const restore = label('projects.restore', '恢复');
const question = label('projects.confirmDeprecateFact').replace('{{factKey}}', edition.fact_key);
const url = `#/projects?id=${book.id}&tab=facts`;

async function open(page, mockApi, mayWrite) {
    await page.route('**/api/**', route => {
        const request = route.request(), path = new URL(request.url()).pathname;
        if ((request.method() === 'GET' && allowed.has(path)) ||
            (mayWrite && request.method() === 'POST' && path === endpoint)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${path}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/projects', { json: { projects: [book], total: 1 } });
    mockApi.respond('GET', '/api/projects/dashboard-summary', { json: {} });
    mockApi.respond('GET', detail, { json: book });
    mockApi.respond('GET', stats, { json: { fact_count: 2 } });
    let retired = false;
    mockApi.respond('GET', facts, (_, query) => ({ json:
        retired ? (query.searchParams.has('exclude_deprecated') ? [index] : [{ ...edition, confidence: 'deprecated' }, index]) : [edition, index]
    }));
    const main = await visit(page, url.slice(2));
    const table = main.getByRole('table', { name: label('projects.tabFacts', '事实黑板'), exact: true });
    const row = table.getByRole('row').filter({ hasText: edition.fact_key });
    const other = table.getByRole('row').filter({ hasText: index.fact_key });
    await expect(row).toBeVisible();
    return { main, row, other, trigger: button(row, deprecate), stampRetired: () => { retired = true; } };
}

test.describe('read-only library project', () => {
    test.use({ appPermissions: ['auth:self', 'project:read'] });
    test('shows the original disabled archive action without opening a dialog', async ({ page, mockApi }) => {
        const { trigger } = await open(page, mockApi, false);
        await expect(trigger).toBeDisabled();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(mockApi.writes()).toEqual([]);
    });
});

for (const [width, colorScheme, hasTouch] of [[1440, 'light', false], [390, 'dark', true]]) {
    test.describe(`archive a library record at ${width}px`, () => {
        test.use({ appPermissions: ['auth:self', 'project:read', 'project:write'], viewport: { width, height: 900 }, colorScheme, hasTouch });
        test('preserves the row, cancellation, simulated retries and query filtering', async ({ page, mockApi }) => {
            const { main, row, other, trigger, stampRetired } = await open(page, mockApi, true);
            const popup = page.getByRole('dialog').filter({ hasText: question }).last();
            const cancel = button(popup, label('common.cancel', '取消'));
            const accept = button(popup, label('common.ok', '确定'));
            const click = control => hasTouch ? control.tap() : control.click();
            const reveal = async () => {
                await trigger.scrollIntoViewIfNeeded();
                if (hasTouch) await trigger.tap();
                else await trigger.press('Enter');
                await expect(popup).toBeVisible();
                await expect.poll(async () => (await popup.boundingBox())?.y ?? -10_000).toBeGreaterThan(-1_000);
            };
            const query = '?limit=200&include_link_counts=true&exclude_deprecated=true';
            const reads = () => mockApi.calls('GET', facts);

            await reveal();
            const anchor = await trigger.boundingBox();
            const box = await popup.boundingBox();
            const named = await page.getByRole('dialog', { name: question, exact: true }).count();
            const focusesCancel = await cancel.evaluate(el => el === document.activeElement);
            console.log('fact confirmation layout', width, JSON.stringify({ anchor, box, named, focusesCancel }));
            if (!hasTouch && focusesCancel) await page.keyboard.press('Escape');
            else await click(cancel);
            await expect(popup).toBeHidden();
            await expect(trigger).toBeFocused();
            expect(mockApi.writes()).toEqual([]);

            const before = reads().length;
            let release;
            const pending = new Promise(resolve => { release = resolve; });
            mockApi.respond('POST', endpoint, async () => {
                await pending;
                return { status: 503, json: { error: failure } };
            });
            try {
                await reveal();
                const rect = await accept.boundingBox();
                await click(accept);
                await expect.poll(() => mockApi.writes().length).toBe(1);
                await expect(cancel).toBeEnabled();
                await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
                await expect(popup).toBeVisible();
                if (hasTouch) await cancel.tap();
            } finally { release(); }
            await expect(page.getByRole('alert').filter({ hasText: failure })).toBeVisible();
            await expect(popup).toBeHidden();
            await expect(trigger).toBeEnabled();
            await expect(other).toBeVisible();
            expect(reads()).toHaveLength(before);

            mockApi.respond('POST', endpoint, () => {
                stampRetired();
                return { json: {} };
            });
            await reveal();
            await click(accept);
            await expect(popup).toBeHidden();
            await expect(page.getByRole('alert').filter({ hasText: label('projects.saved', '已保存') })).toBeVisible();
            await expect(row).toHaveCount(0);
            await expect(other).toBeVisible();
            expect(reads()).toHaveLength(before + 1);
            expect(reads().every(call => call.query === query)).toBe(true);
            await main.getByRole('checkbox', { name: label('projects.hideDeprecated', '隐藏废弃'), exact: true }).press('Space');
            await expect(button(row, restore)).toBeVisible();
            await expect(button(row, deprecate)).toHaveCount(0);
            expect(reads().at(-1).query).toBe('?limit=200&include_link_counts=true');
            await expect(page).toHaveURL(value => value.hash === url);
            expect(mockApi.writes().map(r => [r.method, r.path, r.body, r.status])).toEqual([
                ['POST', endpoint, { fact_key: edition.fact_key }, 503], ['POST', endpoint, { fact_key: edition.fact_key }, 200]
            ]);
            expect(named).toBe(1);
            if (!hasTouch) expect(focusesCancel).toBe(true);
            expect([anchor.width, anchor.height]).toEqual([52, 24]);
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
            expect(Math.min(Math.abs(box.y - anchor.y - anchor.height), Math.abs(box.y + box.height - anchor.y))).toBeLessThan(16);
        });
    });
}
