import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

const logsPath = '/api/hitl/logs';
const allowed = new Set([logsPath, '/api/auth/validate', '/api/notifications/summary']);
const placeholder = label('hitl.searchPlaceholder');
const books = Array.from({ length: 24 }, (_, i) => ({
    id: i === 0 ? '阅览编号甲' : `library-log-${i}`,
    toolName: i === 1 ? '古籍目录校订' : `图书登记 ${i}`,
    conversationId: i === 2 ? '目录讨论乙' : `library-notes-${i}`,
    payload: JSON.stringify({ title: i === 3 ? '河畔植物志' : '普通图书' }),
    comment: i === 4 ? '复核版次丙' : '虚构馆藏意见',
    decision: 'approve',
    decidedBy: 'human',
    createdAt: '2026-11-01T08:00:00Z'
}));
const query = (page = 1, q) => ({ page: String(page), pageSize: '20', ...(q && { q }) });

test.use({ appPermissions: ['auth:self', 'hitl:read'], reducedMotion: 'reduce' });

function metrics(locator, origin) {
    return locator.evaluate((el, parent) => {
        const b = el.getBoundingClientRect(), css = getComputedStyle(el);
        const round = n => Math.round(n * 10) / 10;
        return {
            bounds: [b.x - parent.x, b.y - parent.y, b.width, b.height].map(round),
            textStart: round(b.x - parent.x + parseFloat(css.borderLeftWidth) + parseFloat(css.paddingLeft)),
            font: [css.fontFamily, css.fontSize, css.lineHeight, css.fontWeight],
            surface: [css.backgroundColor, css.borderColor, css.borderRadius],
            color: css.color, placeholder: getComputedStyle(el, '::placeholder').color
        };
    }, origin);
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: read-only log search, pagination, keyboard and clear`, async ({ page, mockApi }, info) => {
        await page.clock.install();
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (allowed.has(pathname) || !/^\/api(?:\/|$)/.test(pathname))) return route.fallback();
            mockApi.unexpected.push(`Unexpected request in HITL log search test: ${request.method()} ${pathname}`);
            return route.abort();
        });
        mockApi.respond('GET', logsPath, (_entry, url) => {
            const q = (url.searchParams.get('q') || '').trim();
            // Mirror the fields in appendHitlListFilters for these literal fixture terms only.
            const matching = books.filter(book => [book.id, book.toolName, book.conversationId, book.payload, book.comment]
                .some(value => value.includes(q)));
            const page = Number(url.searchParams.get('page'));
            const pageSize = Number(url.searchParams.get('pageSize'));
            return { json: { items: matching.slice((page - 1) * pageSize, page * pageSize),
                page, pageSize, total: matching.length, retentionDays: 30 } };
        });
        const main = await visit(page, 'hitl?tab=logs');
        const panel = main.locator('.hitl-logs-panel');
        const toolbar = panel.locator('.cs-table-toolbar');
        const input = toolbar.getByPlaceholder(placeholder, { exact: true });
        const wrapper = toolbar.locator('.semi-input-wrapper, .hitl-log-search');
        const clear = toolbar.locator('.semi-input-clearbtn, .hitl-log-search-clear');
        const filters = toolbar.getByRole('combobox');
        const rows = panel.getByRole('grid').locator('tbody').getByRole('row');
        const requests = () => mockApi.calls('GET', logsPath).map(call => Object.fromEntries(new URLSearchParams(call.query)));
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(input).toHaveValue('');
        await expect(input).toHaveAttribute('placeholder', '工具名、会话 ID、载荷、备注…');
        await expect(filters).toHaveText(['全部', '全部']);
        await expect(rows).toHaveCount(20);
        await expect(clear).toHaveCount(0);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 400));
        expect(requests()).not.toHaveLength(0);
        expect(requests().every(value => JSON.stringify(value) === JSON.stringify(query()))).toBe(true);

        const origin = await toolbar.boundingBox();
        const layout = {
            search: await metrics(wrapper, origin), input: await metrics(input, origin),
            filters: [await metrics(filters.nth(0), origin), await metrics(filters.nth(1), origin)]
        };
        expect(layout.search.bounds).toEqual([0, 0, 220, 32]);
        expect(layout.input.textStart).toBe(13);
        expect(layout.input.font.slice(1)).toEqual(['14px', '30px', '400']);
        expect(layout.filters.map(filter => filter.bounds)).toEqual(
            [[228, 0, 120, 32], width === 390 ? [0, 40, 150, 32] : [356, 0, 150, 32]]
        );
        await info.attach('search-idle', { body: await wrapper.screenshot(), contentType: 'image/png' });
        await panel.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
        await expect.poll(() => requests().at(-1)).toEqual(query(2));
        await expect(rows).toHaveCount(4);

        const before = requests().length;
        const term = '  古籍目录校订  ';
        await input.fill(term);
        await expect(input).toHaveValue(term);
        await expect.poll(() => requests().slice(before)).toEqual([query()]);
        await page.clock.runFor(349);
        expect(requests().slice(before)).toEqual([query()]);
        await page.clock.runFor(1);
        await expect.poll(() => requests().slice(before)).toEqual([query(), query(1, term)]);
        await expect(rows).toHaveCount(1);
        await expect(rows.first()).toContainText(books[1].toolName);
        const focus = await metrics(wrapper, origin);
        await input.hover();
        await expect(clear).toBeVisible();
        const clearLayout = await metrics(clear, await wrapper.boundingBox());
        expect(clearLayout.bounds).toEqual([187, 1, 32, 30]);
        await info.attach('search-filled', { body: await wrapper.screenshot(), contentType: 'image/png' });

        await page.keyboard.press('Tab');
        await expect(filters.nth(0)).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(filters.nth(1)).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(filters.nth(0)).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(input).toBeFocused();
        const keyboardBefore = requests().length;
        await page.keyboard.press('Enter');
        await page.keyboard.press('Escape');
        await page.clock.runFor(350);
        expect(requests().slice(keyboardBefore)).toEqual([]);
        await expect(input).toHaveValue(term);

        for (const [index, text] of [[2, books[2].conversationId], [3, '河畔植物志'], [4, books[4].comment], [0, books[0].id]]) {
            const count = requests().length;
            await input.fill(text);
            await page.clock.runFor(350);
            await expect.poll(() => requests().slice(count)).toEqual([query(1, text)]);
            await expect(rows).toHaveCount(1);
            await expect(rows.first()).toContainText(books[index].toolName);
        }
        // Enough records match this term to retain a second filtered page.
        await input.fill('library');
        await page.clock.runFor(350);
        await expect.poll(() => requests().at(-1)).toEqual(query(1, 'library'));
        await panel.getByRole('button', { name: paginationLabel('page', 2), exact: true }).click();
        await expect.poll(() => requests().at(-1)).toEqual(query(2, 'library'));
        await input.focus();
        await expect(clear).toBeVisible();
        const beforeClear = requests().length;
        const clearBounds = await clear.boundingBox();
        await page.mouse.move(clearBounds.x + clearBounds.width / 2, clearBounds.y + clearBounds.height / 2);
        await page.mouse.down();
        // The existing clear control updates on press, before releasing the mouse.
        await expect(input).toHaveValue('');
        await page.mouse.up();
        const focusAfterClear = await input.evaluate(el => el === document.activeElement);
        await expect.poll(() => requests().slice(beforeClear)).toEqual([query(1, 'library')]);
        await page.clock.runFor(349);
        expect(requests().slice(beforeClear)).toEqual([query(1, 'library')]);
        await page.clock.runFor(1);
        await expect.poll(() => requests().slice(beforeClear)).toEqual([query(1, 'library'), query()]);
        await expect(rows).toHaveCount(20);
        await expect(clear).toHaveCount(0);
        await expect(filters).toHaveText(['全部', '全部']);
        expect(mockApi.writes()).toEqual([]);
        await expect(page).toHaveURL(/#\/hitl\?tab=logs$/);
        await info.attach('search-observations', {
            body: JSON.stringify({ layout, focus, clearLayout, focusAfterClear, requests: requests() }),
            contentType: 'application/json'
        });
        expect(focusAfterClear).toBe(false);
    });
}
