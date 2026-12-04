import { expect, label, test, visit } from './fixtures.mjs';

const endpoint = '/api/batch-tasks';
const queueId = 'library-inventory-progress';
const detailPath = `${endpoint}/${queueId}`;
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', endpoint, detailPath]);
const queueTitle = '阅览室书目核对';
const emptyTitle = '尚无书目的队列';
const tasks = ['completed', 'failed', 'cancelled', 'blocked', 'running', 'pending'].map((status, index) => ({
    id: `library-check-${index}`, status, title: `书目 ${index + 1}`
}));
const updatedTasks = tasks.map((item, index) => index === 5 ? { ...item, status: 'completed' } : item);
const fixture = { id: queueId, title: queueTitle, status: 'paused', scheduleMode: 'manual', agentMode: 'single', tasks };
const progressName = title => `${label('tasks.batchQueueTitle', '批量任务队列')} · ${title}`;

test.use({ appPermissions: ['auth:self', 'tasks:read'] });

function metrics(el) {
    const track = el.firstElementChild;
    const fill = track.firstElementChild;
    const count = track.nextElementSibling;
    const css = getComputedStyle(el), trackCss = getComputedStyle(track), fillCss = getComputedStyle(fill);
    const trackBox = track.getBoundingClientRect();
    const round = n => Math.round(n * 100) / 100;
    const countCss = count && getComputedStyle(count);
    return {
        dimensions: [round(trackBox.width), trackBox.height],
        fraction: round(100 * fill.getBoundingClientRect().width / trackBox.width),
        margins: [css.marginTop, css.marginBottom], background: trackCss.backgroundColor,
        fill: fillCss.backgroundColor, transition: fillCss.transitionDuration,
        count: countCss ? [count.textContent, countCss.fontWeight, countCss.minWidth,
            countCss.marginLeft, round(count.getBoundingClientRect().y - trackBox.y)] : null
    };
}

for (const [width, theme, motion, trackColor, listColor, detailColor] of [
    [1440, 'light', 'no-preference', 'rgba(36, 55, 88, 0.035)', 'rgb(59, 179, 70)', 'rgb(56, 95, 198)'],
    [390, 'dark', 'reduce', 'rgba(167, 184, 215, 0.043)', 'rgb(93, 194, 100)', 'rgb(155, 184, 255)']
]) {
    test(`${width}px ${theme}: queue progress preserves the finished count and detail refresh`, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
        await page.route('**/api/**', route => {
            const request = route.request();
            const { pathname } = new URL(request.url());
            if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
            mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', endpoint, { json: { queues: [fixture, { ...fixture, id: 'empty-library-queue', title: emptyTitle, tasks: [] }], total: 2 } });
        let detailTasks = tasks;
        mockApi.respond('GET', detailPath, () => ({ json: { queue: { ...fixture, status: 'running', tasks: detailTasks } } }));

        const main = await visit(page, 'tasks?tab=queues');
        const table = main.getByRole('grid');
        const row = table.getByRole('row').filter({ hasText: queueTitle });
        const empty = table.getByRole('row').filter({ hasText: emptyTitle });
        await expect(row.getByText('67%（4/6）', { exact: true })).toBeVisible();
        await expect(empty.getByText('0%（0/0）', { exact: true })).toBeVisible();
        const listBar = row.getByRole('progressbar');
        const emptyBar = empty.getByRole('progressbar');
        await expect(listBar).toHaveAttribute('aria-valuenow', '67');
        await expect(emptyBar).toHaveAttribute('aria-valuenow', '0');
        const list = await listBar.evaluate(metrics);
        const none = await emptyBar.evaluate(metrics);
        for (const [sample, fraction] of [[list, 67], [none, 0]]) {
            expect(sample.dimensions[1]).toBe(4);
            expect(sample.fraction).toBeCloseTo(fraction, 1);
            expect(sample).toMatchObject({ background: trackColor, fill: listColor, margins: ['4px', '4px'], count: null });
        }

        await row.getByRole('button', { name: '详情', exact: true }).click();
        const drawer = page.getByRole('dialog');
        const block = drawer.locator('.task-progress-block');
        const bar = block.getByRole('progressbar');
        const number = bar.locator(':scope > :last-child');
        await expect(number).toHaveText('67%');
        await expect(bar).toHaveAttribute('aria-valuenow', '67');
        await expect(block.getByText(label('tasks.finishedProgressHint'), { exact: true })).toBeVisible();
        await expect(drawer.getByRole('button', { name: '开始执行', exact: true })).toBeDisabled();
        await expect(drawer.getByRole('button', { name: '暂停', exact: true })).toBeDisabled();
        const initial = await bar.evaluate(metrics);
        expect(initial.dimensions[1]).toBe(4);
        expect(initial.fraction).toBeCloseTo(67, 1);
        expect(initial).toMatchObject({ background: trackColor, fill: detailColor, margins: ['4px', '4px'] });
        expect(initial.count.slice(0, 4)).toEqual(['67%', '600', '45px', '16px']);
        await number.evaluate(el => {
            window.queueNumberSamples = [el.textContent];
            const observer = new MutationObserver(() => window.queueNumberSamples.push(el.textContent));
            observer.observe(el, { characterData: true, childList: true, subtree: true });
        });
        const before = mockApi.calls('GET', detailPath).length;
        detailTasks = updatedTasks;
        await expect.poll(() => mockApi.calls('GET', detailPath).length, { timeout: 8000 }).toBeGreaterThan(before);
        await expect(bar).toHaveAttribute('aria-valuenow', '83');
        await expect.poll(async () => (await bar.evaluate(metrics)).fraction).toBeCloseTo(83, 1);
        const updated = await bar.evaluate(metrics);
        const samples = await page.evaluate(() => window.queueNumberSamples);
        await info.attach('queue-progress-measurement', { body: JSON.stringify({ list, none, initial, updated, samples }), contentType: 'application/json' });
        console.log('queue progress sizing', width, JSON.stringify({ list, none, initial, updated }));
        console.log('queue progress numbers', width, JSON.stringify(samples));
        await expect(number).toHaveText('83%', { timeout: 1800 });
        const intermediate = samples.some(text => Number.parseInt(text, 10) > 67 && Number.parseInt(text, 10) < 83);
        if (motion === 'no-preference') expect(intermediate).toBe(true);

        await expect(bar).toHaveAccessibleName(progressName(queueTitle), { timeout: 1500 });
        await expect(bar).toHaveAttribute('aria-valuetext', '83%（5/6）');
        await expect(listBar).toHaveAccessibleName(progressName(queueTitle));
        await expect(listBar).toHaveAttribute('aria-valuetext', '67%（4/6）');
        await expect(emptyBar).toHaveAccessibleName(progressName(emptyTitle));
        await expect(emptyBar).toHaveAttribute('aria-valuetext', '0%（0/0）');
        expect(updated.transition).toBe(motion === 'reduce' ? '0s' : '0.3s');
        if (motion === 'reduce') expect(intermediate).toBe(false);
        expect(mockApi.requests.every(entry => entry.method === 'GET' && allowed.has(entry.path))).toBe(true);
        expect(mockApi.writes()).toEqual([]);
    });
}
