import { expect, label, test, visit, paginationLabel } from './fixtures.mjs';

const list = '/api/hitl/logs';
const record = {
    id: 'library reading #01',
    toolName: '纸质馆藏目录登记',
    status: 'decided',
    decision: 'approve',
    decidedBy: 'human',
    reviewer: 'human',
    conversationId: 'library-catalog-notes',
    auditBackend: '馆藏复核',
    auditModel: '纸本目录',
    mode: 'approval',
    createdAt: '2026-11-01T08:42:11Z',
    decidedAt: '2026-11-01T08:44:15Z',
    comment: '核对虚构馆藏的出版年份。',
    payload: { collection: '春季书目', shelf: '北侧三号架' }
};
const detail = `${list}/${encodeURIComponent(record.id)}`;
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', list, detail]);
const pageId = 'hitl?tab=logs&source=library';
const shell = '.semi-sidesheet-inner, .cs-fluid-drawer';
const mask = '.semi-sidesheet-mask, .cs-fluid-drawer-backdrop';

test.use({ appPermissions: ['auth:self', 'hitl:read'] });

async function setup(page, mockApi, width, theme) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.route('**/*', route => {
        const request = route.request(), { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (allowed.has(pathname) || !/^\/api(?:\/|$)/.test(pathname))) return route.fallback();
        mockApi.unexpected.push(`Unexpected approval log detail request: ${request.method()} ${pathname}`);
        return route.abort();
    });
    mockApi.respond('GET', list, { json: { items: [record], total: 1, retentionDays: 30 } });
    mockApi.respond('GET', detail, { json: record });
}

const params = url => Object.fromEntries(new URLSearchParams(new URL(url).hash.split('?')[1]));
const closed = { tab: 'logs', source: 'library' };
const opened = { ...closed, id: record.id };
const detailBox = locator => locator.evaluate(el => {
    const { x, width, height } = el.getBoundingClientRect();
    const getBox = selector => {
        const node = el.querySelector(selector);
        const r = node.getBoundingClientRect(), s = getComputedStyle(node);
        return [Math.round(r.height), s.paddingBlockStart, s.paddingInlineStart, s.paddingBlockEnd];
    };
    return {
        size: [Math.round(width), Math.round(height), Math.round(x + width)],
        bodyScrollLock: getComputedStyle(document.body).overflowY,
        header: getBox('.semi-sidesheet-header, .cs-fluid-drawer-header'),
        body: getBox('.semi-sidesheet-body, .cs-fluid-drawer-body'),
        footer: getBox('.semi-sidesheet-footer, .cs-fluid-drawer-footer')
    };
});

async function focusState(page) {
    return page.evaluate(({ shell }) => {
        const el = document.activeElement;
        if (el === document.body) return 'body';
        if (el.hasAttribute('data-radix-focus-guard')) return 'outside:radix-focus-guard';
        if (el.matches(shell)) return 'dialog';
        if (el.closest(shell)) return 'inside:' + (el.getAttribute('aria-label') || el.textContent.trim());
        if (el.closest('.hitl-logs-panel tbody')) return 'row:' + (el.getAttribute('aria-label') || el.textContent.trim());
        return 'outside:' + (el.getAttribute('aria-label') || el.textContent.trim() || el.tagName.toLowerCase());
    }, { shell });
}

async function armCloseObservation(page) {
    // The hash changes before React updates the shell. Wait for the body scroll
    // lock to be released, then sample the first frame of the closing state.
    // Hit-test the backdrop without clicking any background control.
    await page.evaluate(({ shell, mask }) => {
        window.logCloseObservation = new Promise((resolve, reject) => {
            document.addEventListener('click', () => {
                const deadline = performance.now() + 1500;
                const observe = () => {
                    const detailParam = new URLSearchParams(location.hash.split('?')[1]).has('id');
                    if (detailParam || getComputedStyle(document.body).overflowY === 'hidden') {
                        if (performance.now() >= deadline) return reject(new Error('Log drawer did not release its scroll lock'));
                        requestAnimationFrame(observe);
                        return;
                    }
                    const overlay = document.querySelector(mask);
                    resolve({
                        mounted: Boolean(document.querySelector(shell)),
                        maskMounted: Boolean(overlay),
                        maskIntercepts: document.elementFromPoint(16, 160) === overlay && Boolean(overlay),
                        detailParam
                    });
                };
                requestAnimationFrame(observe);
            }, { once: true, capture: true });
        });
    }, { shell, mask });
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: library log detail preserves close, focus and mounting`, async ({ page, mockApi }, info) => {
        await setup(page, mockApi, width, theme);
        const main = await visit(page, pageId);
        const dialog = page.locator(shell);
        const backdrop = page.locator(mask);
        const trigger = main.locator('.hitl-logs-panel').getByRole('button', { name: label('common.view'), exact: true });
        const headerClose = dialog.locator('.semi-sidesheet-header, .cs-fluid-drawer-header').getByRole('button');
        const footerClose = dialog.locator('.semi-sidesheet-footer, .cs-fluid-drawer-footer')
            .getByRole('button', { name: label('common.close'), exact: true });
        const expand = dialog.getByRole('button', { name: '展开', exact: true });
        const copies = dialog.getByRole('button', { name: '复制', exact: true });
        const observations = { closes: [] };
        await expect(dialog).toHaveCount(0);
        expect(mockApi.calls('GET', detail)).toHaveLength(0);
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        const open = async () => {
            await trigger.press('Enter');
            await expect.poll(() => params(page.url())).toEqual(opened);
            await expect(dialog).toHaveRole('dialog');
            await expect(dialog.getByText(record.toolName, { exact: true })).toBeVisible();
            await expect.poll(async () => (await detailBox(dialog)).size).toEqual([Math.min(width, 720), 900, width]);
        };
        const close = async (method, action) => {
            await armCloseObservation(page);
            await action();
            await expect.poll(() => params(page.url())).toEqual(closed);
            const initial = await page.evaluate(() => window.logCloseObservation);
            await expect(backdrop).toHaveCount(0);
            await expect(dialog).toHaveCount(0);
            observations.closes.push({ method, initial, focus: await focusState(page),
                bodyScrollLock: await page.evaluate(() => getComputedStyle(document.body).overflowY) });
        };

        await open();
        observations.geometry = await detailBox(dialog);
        observations.openFocus = await focusState(page);
        await expect(dialog.getByRole('heading', { name: /审计日志详情/ })).toBeVisible();
        const fields = dialog.locator('dl');
        await expect(fields.locator('dt')).toHaveText([
            '工具', '决策', '状态', '审批方', '审批方类型', '审批引擎', '会话', '模式', '创建时间', '裁决时间', 'ID', '备注'
        ]);
        const [created, decided] = await page.evaluate(values => values.map(stamp =>
            new Date(stamp).toLocaleString('zh-CN', { hour12: false })), [record.createdAt, record.decidedAt]);
        await expect(fields.locator('dd')).toHaveText([
            record.toolName, '通过', '已裁决', '人工', '人工审批', '馆藏复核 · 纸本目录', record.conversationId,
            'approval', created, decided, record.id, record.comment
        ]);
        await expect(dialog.getByText('载荷 (JSON)', { exact: true })).toBeVisible();
        await expect(expand).toHaveAttribute('aria-expanded', 'false');
        await page.keyboard.press('Escape');
        await expect(dialog).toBeVisible();
        expect(params(page.url())).toEqual(opened);

        await headerClose.focus();
        await page.keyboard.press('Shift+Tab');
        observations.beforeHeader = await focusState(page);
        await headerClose.focus();
        for (const control of [copies.nth(0), copies.nth(1), expand, footerClose]) {
            await page.keyboard.press('Tab');
            await expect(control).toBeFocused();
        }
        await page.keyboard.press('Tab');
        observations.afterFooter = await focusState(page);
        await expand.press('Enter');
        await expect(dialog.locator('.cs-json-viewer-body')).toBeVisible();
        await expect(dialog.locator('.cs-json-viewer-body')).toContainText('春季书目');
        await close('footer', () => footerClose.click());
        await open();
        await expect(expand).toHaveAttribute('aria-expanded', 'false');
        await close('header', () => headerClose.click());

        if (width === 1440) {
            await open();
            await expect(backdrop).toHaveCount(1);
            expect(await backdrop.evaluate(el => document.elementFromPoint(16, 160) === el)).toBe(true);
            await close('mask', async () => {
                await page.mouse.move(16, 160);
                await page.mouse.down();
                expect(params(page.url())).toEqual(opened);
                await page.mouse.up();
            });
        }
        expect(mockApi.calls('GET', detail)).toHaveLength(observations.closes.length);

        // Enter through the real deep link, with no prior row interaction.
        await visit(page, `${pageId}&id=${encodeURIComponent(record.id)}`);
        await expect(dialog.getByText(record.toolName, { exact: true })).toBeVisible();
        expect(params(page.url())).toEqual(opened);
        observations.deepLinkFocus = await focusState(page);
        await close('deep link', () => footerClose.click());
        expect(mockApi.calls('GET', detail).length).toBeGreaterThan(observations.closes.length - 1);
        expect(mockApi.writes()).toEqual([]);
        await info.attach('log-drawer-observations', { body: JSON.stringify(observations), contentType: 'application/json' });
        expect.soft(observations.geometry).toEqual({
            size: [Math.min(width, 720), 900, width],
            bodyScrollLock: 'hidden',
            header: [68, '24px', '24px', '20px'],
            body: [752, '0px', '24px', '0px'],
            footer: [80, '24px', '24px', '24px']
        });
        expect.soft(observations.openFocus).toBe('row:查看');
        expect.soft(observations.beforeHeader).toBe('outside:' + paginationLabel('pageSize'));
        expect.soft(observations.afterFooter).toBe('body');
        expect.soft(observations.deepLinkFocus).toBe('body');
        for (const { method, initial, focus, bodyScrollLock } of observations.closes) {
            expect.soft(initial, method).toMatchObject({ mounted: true, maskMounted: true, detailParam: false });
            if (width === 1440) expect.soft(initial.maskIntercepts, method).toBe(true);
            expect.soft(focus, method).toBe('body');
            expect.soft(bodyScrollLock, method).toBe('visible');
        }
    });
}

test('library log dismissal skips motion when the browser requests reduced motion', async ({ page, mockApi }) => {
    await setup(page, mockApi, 1440, 'light');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const main = await visit(page, pageId);
    await main.locator('.hitl-logs-panel').getByRole('button', { name: label('common.view'), exact: true }).press('Enter');
    const panel = page.getByRole('dialog', { name: /审计日志详情/ });
    await expect(panel.getByText(record.toolName, { exact: true })).toBeVisible();
    await armCloseObservation(page);
    await panel.locator('.cs-fluid-drawer-footer').getByRole('button').click();
    await expect.poll(() => params(page.url())).toEqual(closed);
    const observation = await page.evaluate(() => window.logCloseObservation);
    expect(observation).toEqual({ mounted: false, maskMounted: false, maskIntercepts: false, detailParam: false });
    expect(await focusState(page)).toBe('body');
    expect(mockApi.writes()).toEqual([]);
});
