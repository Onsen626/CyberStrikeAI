import { expect, label, test, visit } from './fixtures.mjs';

const common = ['/api/auth/validate', '/api/notifications/summary'];
const stamp = '2026-05-02T08:00:00Z';
const conversationId = 'library-plan-progress';
const conversationPath = `/api/conversations/${conversationId}`;
const planPath = `${conversationPath}/plan-tasks`;
const chatName = label('chat.planTasks', '执行计划');
const planCounts = '共 5 项，已完成 2 项';
const assessmentPath = '/api/deep-assessments';
const doneId = 'library-review-progress';
const emptyId = 'library-review-empty';
const doneName = '馆藏复核明细';
const emptyName = '空白目录复核';
const acceptancePath = `${assessmentPath}/${doneId}/acceptance`;

async function onlyReads(page, mockApi, list) {
    const allowed = new Set([...common, ...list]);
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    return allowed;
}

function progressBox(el) {
    const track = el.firstElementChild;
    const fill = track.firstElementChild;
    const count = track.nextElementSibling;
    const round = n => Math.round(n * 100) / 100;
    const rootBox = el.getBoundingClientRect(), trackBox = track.getBoundingClientRect();
    const rootStyle = getComputedStyle(el), trackStyle = getComputedStyle(track), fillStyle = getComputedStyle(fill);
    return {
        root: [round(rootBox.width), rootBox.height], track: [round(trackBox.width), trackBox.height],
        margins: [rootStyle.marginTop, rootStyle.marginBottom], colors: [trackStyle.backgroundColor, fillStyle.backgroundColor],
        fraction: round(100 * fill.getBoundingClientRect().width / trackBox.width),
        text: count ? [count.textContent, getComputedStyle(count).minWidth, getComputedStyle(count).marginLeft,
            round(count.getBoundingClientRect().y - rootBox.y)] : null,
        transition: fillStyle.transitionDuration
    };
}

const widths = [[1440, 'light', 'no-preference'], [390, 'dark', 'reduce']];

test.describe('chat plan presentation', () => {
    test.use({ appPermissions: ['auth:self', 'chat:read', 'chat:write', 'agent:execute'] });

    for (const [width, colorScheme, reducedMotion] of widths) {
        test(`${width}px: opening the plan preserves the draft and reading position`, async ({ page, mockApi }, info) => {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme, reducedMotion });
            const allowed = await onlyReads(page, mockApi, ['/api/conversations', conversationPath, planPath, '/api/projects']);
            const conversation = { id: conversationId, title: '图书馆编目讨论', createdAt: stamp, updatedAt: stamp };
            const entries = Array.from({ length: 30 }, (_, i) => ({ id: `library-message-${i}`,
                role: i % 2 ? 'assistant' : 'user', content: `第 ${i + 1} 条馆藏编目笔记。`, createdAt: stamp }));
            const tasks = ['completed', 'completed', 'in_progress', 'pending', 'pending'].map((status, i) => ({
                id: `book-review-${i}`, subject: `复核书目 ${i + 1}`, status
            }));
            mockApi.respond('GET', '/api/conversations', { json: { conversations: [conversation], total: 1 } });
            mockApi.respond('GET', '/api/projects', { json: { projects: [], total: 0 } });
            mockApi.respond('GET', conversationPath, { json: { ...conversation, messages: entries } });
            mockApi.respond('GET', planPath, { json: { tasks, total: 5, completed: 2, activeStep: 3, running: true } });
            const main = await visit(page, `chat?conversation=${conversationId}`);
            const strip = main.locator('.chat-plan-strip');
            const bar = strip.getByRole('progressbar');
            await expect(strip.getByText(/2\/5/)).toBeVisible();
            await expect(bar).toHaveAttribute('aria-valuenow', '40');
            await expect(main.getByText(entries[0].content, { exact: true })).toBeVisible();
            const draft = main.getByRole('textbox', { name: label('chat.composerLabel', '对话内容'), exact: true });
            await draft.fill('这段馆藏草稿尚未发送');
            const messages = main.locator('.chat-messages');
            const before = await messages.evaluate(el => { el.scrollTop = 150; return el.scrollTop; });
            expect(before).toBe(150);
            const progress = await bar.evaluate(progressBox);
            expect(progress.track[1]).toBe(4);
            expect(progress.fraction).toBeCloseTo(40, 1);

            await strip.getByRole('button', { name: label('chat.planDetails', '详情'), exact: true }).click();
            const sheet = page.locator('.chat-plan');
            await expect(sheet.getByText('复核书目 3', { exact: true })).toBeVisible();
            await expect(sheet.getByText(planCounts, { exact: true })).toBeVisible();
            const sheetBar = sheet.getByRole('progressbar');
            await expect(sheetBar).toHaveAttribute('aria-valuenow', '40');
            const panel = await sheetBar.evaluate(progressBox);
            expect(panel.track[1]).toBe(4);
            expect(panel.fraction).toBeCloseTo(40, 1);
            expect(panel.text.slice(0, 3)).toEqual(['40%', '45px', '16px']);
            const names = await Promise.all([bar, sheetBar].map(item => item.getAttribute('aria-label')));
            const values = await Promise.all([bar, sheetBar].map(item => item.getAttribute('aria-valuetext')));
            await sheet.locator('xpath=ancestor::*[contains(concat(" ", normalize-space(@class), " "), " semi-sidesheet ")][1]')
                .locator('.semi-sidesheet-close').click();
            await expect(sheet).toBeHidden();
            await expect(draft).toHaveValue('这段馆藏草稿尚未发送');
            expect(await messages.evaluate(el => el.scrollTop)).toBe(before);
            expect(mockApi.requests.every(entry => entry.method === 'GET' && allowed.has(entry.path))).toBe(true);
            expect(mockApi.writes()).toEqual([]);
            await info.attach('chat-plan-progress', { body: JSON.stringify({ progress, panel }), contentType: 'application/json' });
            console.log('chat plan progress', width, JSON.stringify({ progress, panel }));
            expect(names).toEqual([chatName, chatName]);
            expect(values).toEqual([planCounts, planCounts]);
            expect([progress.transition, panel.transition]).toEqual(width === 390 ? ['0s', '0s'] : ['0.3s', '0.3s']);
        });
    }
});

test.describe('assessment progress presentation', () => {
    test.use({ appPermissions: ['auth:self', 'assessments:read'] });

    for (const [width, colorScheme, reducedMotion] of widths) {
        test(`${width}px: catalog and acceptance retain counts and layout without an action`, async ({ page, mockApi }, info) => {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme, reducedMotion });
            const donePath = `${assessmentPath}/${doneId}`, emptyPath = `${assessmentPath}/${emptyId}`;
            const eventPath = `${donePath}/events`;
            const allowed = await onlyReads(page, mockApi, [assessmentPath, donePath, emptyPath, eventPath, acceptancePath]);
            const record = (id, name) => ({ id, name, objective: '核对虚构馆藏的编目记录', status: 'draft', created_at: stamp, updated_at: stamp, steps: [] });
            const done = record(doneId, doneName), empty = record(emptyId, emptyName);
            mockApi.respond('GET', assessmentPath, { json: { tasks: [done, empty], has_more: false } });
            mockApi.respond('GET', donePath, { json: { task: done, intent_counts: { completed: 2, retired: 1, pending: 1 }, step_total: 4 } });
            mockApi.respond('GET', emptyPath, { json: { task: empty, intent_counts: {}, step_total: 0 } });
            mockApi.respond('GET', eventPath, { json: { events: [] } });
            const rows = ['has_evidence', 'missing', 'needs_review', 'has_evidence'].map((status, index) => ({
                number: index + 1, text: `馆藏验收 ${index + 1}`, status, facts: [], receipts: []
            }));
            mockApi.respond('GET', acceptancePath, { json: { rows } });
            const list = await visit(page, 'deep-assessments');
            const row = list.getByRole('row').filter({ hasText: doneName });
            const emptyRow = list.getByRole('row').filter({ hasText: emptyName });
            await expect(row.getByText('3 / 4 意图', { exact: true })).toBeVisible();
            await expect(emptyRow.getByText('0 / 0 意图', { exact: true })).toBeVisible();
            const listProgress = row.getByRole('progressbar'), emptyProgress = emptyRow.getByRole('progressbar');
            await expect(listProgress).toHaveAttribute('aria-valuenow', '75');
            await expect(emptyProgress).toHaveAttribute('aria-valuenow', '0');
            const populated = await listProgress.evaluate(progressBox), none = await emptyProgress.evaluate(progressBox);
            expect(populated.fraction).toBeCloseTo(75, 1);
            expect(none.fraction).toBe(0);
            const names = await Promise.all([listProgress, emptyProgress].map(item => item.getAttribute('aria-label')));
            const values = await Promise.all([listProgress, emptyProgress].map(item => item.getAttribute('aria-valuetext')));

            const detail = await visit(page, `deep-assessments?id=${doneId}&tab=acceptance`);
            await expect(detail.getByText('已有证据覆盖 50%', { exact: true })).toBeVisible();
            await expect(detail.getByText('馆藏验收 2', { exact: true })).toBeVisible();
            const acceptance = detail.getByRole('progressbar');
            await expect(acceptance).toHaveAttribute('aria-valuenow', '50');
            await expect.poll(async () => (await acceptance.evaluate(progressBox)).fraction).toBeCloseTo(50, 1);
            const coverage = await acceptance.evaluate(progressBox);
            expect(coverage.root[0]).toBeGreaterThan(coverage.track[0]);
            expect(coverage.root[1]).toBe(coverage.track[1]);
            expect(coverage.text.slice(1, 3)).toEqual(['45px', '16px']);
            const queries = mockApi.calls('GET', emptyPath).map(entry => entry.query);
            expect(queries.length).toBeGreaterThan(0);
            expect(queries.every(query => query === '?step_limit=1')).toBe(true);
            expect(mockApi.requests.every(entry => entry.method === 'GET' && allowed.has(entry.path))).toBe(true);
            expect(mockApi.writes()).toEqual([]);
            await info.attach('assessment-progress', { body: JSON.stringify({ populated, none, coverage }), contentType: 'application/json' });
            console.log('assessment progress', width, JSON.stringify({ populated, none, coverage }));
            await expect(acceptance.locator(':scope > :last-child')).toHaveText('50%', { timeout: 1800 });
            const plan = label('deepAssessments.plan', '意图队列');
            expect(names).toEqual([`${plan} · ${doneName}`, `${plan} · ${emptyName}`]);
            expect(values).toEqual(['3 / 4 意图', '0 / 0 意图']);
            await expect(acceptance).toHaveAccessibleName('已有证据覆盖');
            await expect(acceptance).toHaveAttribute('aria-valuetext', '50%（2/4）');
        });
    }
});
