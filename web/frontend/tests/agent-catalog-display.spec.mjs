import { expect, test, visit } from './fixtures.mjs';

const endpoint = '/api/multi-agent/markdown-agents';
const permitted = new Set(['/api/auth/validate', '/api/notifications/summary', endpoint]);
const intro = '阅览室馆藏的分类索引';
const longFile = '地方志馆藏补遗与书目'.repeat(4) + '.md';
const longSummary = '地方志、诗集和馆藏目录可在阅览室内查阅。'.repeat(9);
const records = [
    { name: '阅览室馆藏', id: 'library-index', filename: 'library-index.md', kind: 'main', is_orchestrator: true, description: intro },
    { name: '地方志补遗', id: 'gazetteer-index', filename: longFile, kind: 'folio-v2', description: longSummary },
    { name: '', id: '空白书目', filename: '', kind: '', description: '' }
];
test.use({ appPermissions: ['auth:self', 'agents:read'] });

const palette = {
    light: {
        purple: ['rgb(92, 15, 117)', 'rgba(158, 40, 179, 0.15)'],
        gray: ['rgb(46, 50, 56)', 'rgba(107, 112, 117, 0.15)']
    },
    dark: {
        purple: ['rgb(239, 206, 240)', 'rgba(181, 83, 194, 0.15)'],
        gray: ['rgb(230, 232, 234)', 'rgba(136, 141, 146, 0.15)']
    }
};

async function inspectLabel(locator) {
    return locator.evaluate(el => {
        const style = getComputedStyle(el), box = el.getBoundingClientRect();
        return {
            width: Math.round(box.width), height: Math.round(box.height),
            font: style.fontSize, line: style.lineHeight, color: style.color, fill: style.backgroundColor,
            radius: style.borderRadius, max: style.maxWidth, clipped: el.scrollWidth > el.clientWidth
        };
    });
}

async function inlineWidth(element, padding = 0) {
    return element.evaluate((el, padding) => {
        const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
        const range = document.createRange();
        range.selectNodeContents(text);
        return Math.round(range.getBoundingClientRect().width + padding);
    }, padding);
}

for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
    test(`${width}px ${theme}: catalog tags, filenames and descriptions keep their display and focus`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/api/**', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && permitted.has(pathname)) return route.fallback();
            mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
            return route.abort('blockedbyclient');
        });
        mockApi.respond('GET', endpoint, { json: { agents: records } });
        const main = await visit(page, 'agents-management');
        const grid = main.getByRole('grid');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(grid.getByRole('columnheader')).toHaveText(['智能体', '类型', '描述', '操作']);
        const rows = grid.locator('tbody tr');
        await expect(rows).toHaveCount(3);
        const reads = () => mockApi.calls('GET', endpoint).length;
        const initialReads = reads();
        const cell = (row, column) => rows.nth(row).getByRole('gridcell').nth(column);
        const exact = (within, selector, name) => within.locator(selector).filter({ hasText: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') });
        const badge = (within, name) => exact(within, '.semi-tag, .agent-catalog-badge', name);
        const orchestrator = badge(cell(0, 0), '编排器');
        for (const [element, name, boxWidth, tone] of [
            [orchestrator, '编排器', width === 1440 ? 52 : 33, 'purple'],
            [badge(cell(0, 1), 'main'), 'main', null, 'gray'],
            [badge(cell(1, 1), 'folio-v2'), 'folio-v2', null, 'gray'],
            [badge(cell(2, 1), 'sub'), 'sub', null, 'gray']
        ]) {
            await expect(element).toBeVisible();
            const properties = await inspectLabel(element);
            console.log('Agent badge', width, name, JSON.stringify(properties));
            const [color, fill] = palette[theme][tone];
            expect(properties).toMatchObject({ width: boxWidth ?? await inlineWidth(element, 16), height: 20, font: '12px', line: '16px', radius: '6px', color, fill });
            await expect(element).not.toHaveAttribute('tabindex', '0');
        }
        await expect(rows.nth(1).getByText('编排器', { exact: true })).toHaveCount(0);

        const filename = exact(cell(0, 0), '.semi-typography, .agent-catalog-filename', 'library-index.md');
        const longFilename = exact(cell(1, 0), '.semi-typography, .agent-catalog-filename', longFile);
        const short = exact(cell(0, 2), '.semi-typography, .agent-catalog-description', intro);
        const clipped = exact(cell(1, 2), '.semi-typography, .agent-catalog-description', longSummary);
        const empty = exact(cell(2, 2), '.semi-typography, .agent-catalog-description', '—');
        await expect(cell(2, 0)).toHaveText('空白书目');
        for (const [element, name, boxWidth, height] of [
            [filename, 'filename', width === 1440 ? null : 74, width === 1440 ? 20 : 40],
            [longFilename, 'long filename', width === 1440 ? 304 : 74, width === 1440 ? 40 : 180],
            [short, 'short', 140, 20], [clipped, 'long', 460, 20], [empty, 'empty', null, 20]
        ]) {
            await expect(element).toBeVisible();
            const properties = await inspectLabel(element);
            console.log('Agent catalog label', width, name, JSON.stringify(properties));
            expect(properties).toMatchObject({
                width: boxWidth ?? await inlineWidth(element), height, font: '14px', line: '20px',
                color: theme === 'light' ? 'rgb(115, 127, 147)' : 'rgb(146, 159, 181)'
            });
        }
        const heading = await cell(0, 0).getByText('阅览室馆藏', { exact: true }).boundingBox();
        const marker = await orchestrator.boundingBox(), file = await filename.boundingBox();
        expect(marker.x).toBeGreaterThan(heading.x + heading.width);
        expect(file.x).toBe(heading.x);
        expect(file.y).toBeGreaterThanOrEqual(marker.y + marker.height);
        await expect(clipped).toHaveCSS('max-width', '460px');
        await expect(clipped).toHaveCSS('text-overflow', 'ellipsis');
        const fits = el => el.scrollWidth <= el.clientWidth;
        expect(await clipped.evaluate(fits)).toBe(false);
        expect(await short.evaluate(fits)).toBe(true);
        expect(await empty.evaluate(fits)).toBe(true);

        const layout = await grid.evaluate(table => ({
            table: table.offsetWidth, view: table.closest('.cs-table-scroll').clientWidth,
            header: table.tHead.offsetHeight, columns: Array.from(table.tHead.rows[0].cells, el => el.offsetWidth),
            rows: Array.from(table.tBodies[0].rows, el => el.offsetHeight),
            page: document.documentElement.scrollWidth
        }));
        console.log('Agent display layout', width, JSON.stringify(layout));
        expect(layout).toEqual(width === 1440
            ? { table: 1118, view: 1118, header: 38, columns: [336, 110, 492, 180], rows: [73, 93, 57], page: width }
            : { table: 888, view: 324, header: 38, columns: [106, 110, 492, 180], rows: [133, 233, 57], page: width });
        const tooltip = page.getByRole('tooltip').filter({ hasText: longSummary });
        await short.hover({ position: { x: 4, y: 8 } });
        await page.waitForTimeout(350);
        await expect(page.getByRole('tooltip')).toHaveCount(0);
        await expect(short).not.toHaveAttribute('aria-describedby', /\S/);
        await clipped.hover({ position: { x: 10, y: 10 } });
        await expect(tooltip).toHaveText(longSummary);
        await expect(tooltip).toBeVisible();
        const tooltipId = await tooltip.getAttribute('id');
        expect(tooltipId).toMatch(/\S/);
        await expect(clipped).toHaveAttribute('aria-describedby', tooltipId);
        await page.mouse.move(2, 2);
        await expect(tooltip).toBeHidden();

        const details = grid.getByRole('button', { name: '详情', exact: true });
        await details.first().focus();
        await page.keyboard.press('Tab');
        await expect(clipped).toBeFocused();
        await expect(tooltip).toBeVisible();
        await expect(clipped).toHaveAccessibleDescription(longSummary);
        await page.keyboard.press('Escape');
        await expect(tooltip).toBeHidden();
        await expect(clipped).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(details.nth(1)).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(details.nth(2)).toBeFocused();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        expect(reads()).toBe(initialReads);
        expect(mockApi.requests.every(r => r.method === 'GET' && permitted.has(r.path))).toBe(true);
    });
}
