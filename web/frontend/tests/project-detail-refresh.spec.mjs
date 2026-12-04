import { expect, label, test, visit } from './fixtures.mjs';

const id = 'library-refresh';
const path = `/api/projects/${id}`;
const statsPath = `${path}/stats`;
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects',
    '/api/projects/dashboard-summary', path, statsPath]);
const initialTitle = '阅览室目录整理';
const updatedTitle = '阅览室目录校订';
const pointerTitle = '阅览室目录终版';
const location = `projects?id=${id}&tab=settings`;
const refreshName = label('common.refresh', '刷新');
const record = name => ({ id, name, description: '虚构馆藏项目', status: 'active' });

test.use({ appPermissions: ['auth:self', 'project:read'] });

async function open(page, mockApi) {
    await page.route('**/api/**', route => {
        const request = route.request();
        const { pathname } = new URL(request.url());
        if (request.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/projects', { json: { projects: [record(initialTitle)], total: 1 } });
    mockApi.respond('GET', '/api/projects/dashboard-summary', { json: {} });
    mockApi.respond('GET', path, { json: record(initialTitle) });
    mockApi.respond('GET', statsPath, { json: { fact_count: 2 } });
    const main = await visit(page, location);
    const card = main.locator('.project-detail-head');
    await expect(card.getByRole('heading', { name: initialTitle, exact: true })).toBeVisible();
    await expect(card.getByRole('button')).toHaveCount(2);
    await expect(card.getByRole('button', { name: label('assets.projectAssets'), exact: true })).toHaveCount(0);
    await expect(card.getByRole('button', { name: label('projects.addFactCta') })).toBeDisabled();
    return { main, card };
}

function observe(button) {
    return button.evaluate(el => {
        const box = el.getBoundingClientRect();
        const glyph = getComputedStyle(el.querySelector('svg'));
        const style = getComputedStyle(el);
        return {
            size: [box.width, box.height], glyph: [glyph.width, glyph.height],
            padding: [style.paddingInlineStart, style.paddingInlineEnd],
            foreground: style.color, radius: style.borderRadius,
            pointer: style.pointerEvents, focused: el.matches(':focus-visible'),
            outline: [style.outlineStyle, style.outlineWidth, style.outlineOffset],
            motions: [...el.querySelectorAll('*')].map(node => getComputedStyle(node).animationName).filter(name => name !== 'none')
        };
    });
}

for (const [width, theme, motion] of [[1440, 'light', 'no-preference'], [390, 'dark', 'reduce']]) {
    test(`${width}px ${theme}: project summary refresh only reads details and statistics`, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: motion });
        const { main, card } = await open(page, mockApi);
        const button = card.getByRole('button').first();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(button).toBeEnabled();
        await expect(button).toHaveCSS('pointer-events', 'auto');
        const counts = () => [path, statsPath].map(url => mockApi.calls('GET', url).length);
        const before = counts();
        expect(before.every(count => count > 0)).toBe(true);
        const added = () => counts().map((count, index) => count - before[index]);
        const allBefore = mockApi.requests.length;
        const samples = {};
        await page.mouse.move(0, 0);
        await button.focus();
        await page.keyboard.press('Tab');
        await expect(main.getByRole('tab', { selected: true })).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await expect(button).toBeFocused();
        samples.ready = await observe(button);

        let releaseProject, releaseStats;
        const project = new Promise(resolve => { releaseProject = resolve; });
        const stats = new Promise(resolve => { releaseStats = resolve; });
        mockApi.respond('GET', path, async () => { await project; return { json: record(updatedTitle) }; });
        mockApi.respond('GET', statsPath, async () => { await stats; return { json: { fact_count: 3 } }; });
        try {
            await page.keyboard.press('Enter');
            await expect.poll(added).toEqual([1, 1]);
            await expect(button).toHaveCSS('pointer-events', 'none');
            await expect(button).toBeEnabled();
            await expect(button).toBeFocused();
            samples.pending = await observe(button);

            const box = await button.boundingBox();
            await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
            await expect(button).not.toBeFocused();
            await page.mouse.move(0, 0);
            await button.focus();
            for (const [index, key] of ['Enter', 'Space'].entries()) {
                await page.keyboard.press(key);
                await expect.poll(added).toEqual([2 + index, 2 + index]);
                await expect(button).toBeFocused();
            }
            releaseProject();
            await expect(card.getByRole('heading', { name: updatedTitle, exact: true })).toBeVisible();
            await expect(button).toHaveCSS('pointer-events', 'none');
        } finally {
            releaseProject();
            releaseStats();
        }
        await expect(button).toHaveCSS('pointer-events', 'auto');
        await expect(button).toBeFocused();
        samples.settled = await observe(button);
        mockApi.respond('GET', path, { json: record(pointerTitle) });
        await button.click();
        await expect(card.getByRole('heading', { name: pointerTitle, exact: true })).toBeVisible();
        await expect.poll(added).toEqual([4, 4]);
        const refreshes = mockApi.requests.slice(allBefore);
        expect(refreshes).toHaveLength(8);
        expect(refreshes.every(entry => entry.method === 'GET' && [path, statsPath].includes(entry.path) && !entry.query)).toBe(true);
        expect(mockApi.writes()).toEqual([]);
        await expect(main.getByRole('tab', { name: label('projects.tabSettings') })).toHaveAttribute('aria-selected', 'true');
        await expect(page).toHaveURL(new RegExp(`#/${location.replace('?', '\\?')}$`));
        await info.attach('refresh-observations', { body: JSON.stringify(samples), contentType: 'application/json' });
        console.log(`Project refresh ${width}px`, JSON.stringify(samples));
        for (const [phase, sample] of Object.entries(samples)) {
            expect(sample).toMatchObject({
                size: [32, 32], glyph: ['16px', '16px'], padding: ['8px', '8px'],
                foreground: theme === 'light' ? 'rgb(102, 1, 229)' : 'rgb(255, 255, 255)', radius: '6px',
                pointer: phase === 'pending' ? 'none' : 'auto', focused: true,
                outline: ['solid', '2px', '3px']
            });
        }
        expect(samples.pending.motions).toEqual(motion === 'reduce' ? [] : ['cs-refresh-turn']);
    });
}

test('the icon-only project refresh has a stable accessible name while reading', async ({ page, mockApi }) => {
    const { card } = await open(page, mockApi);
    const button = card.getByRole('button').first();
    await expect(button).toHaveAccessibleName(refreshName, { timeout: 1500 });
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    mockApi.respond('GET', statsPath, async () => { await pending; return { json: { fact_count: 3 } }; });
    try {
        await button.press('Enter');
        await expect(button).toHaveAttribute('aria-busy', 'true');
        await expect(button).toHaveAccessibleName(refreshName);
    } finally { release(); }
    await expect(button).not.toHaveAttribute('aria-busy', 'true');
    expect(mockApi.writes()).toEqual([]);
});
