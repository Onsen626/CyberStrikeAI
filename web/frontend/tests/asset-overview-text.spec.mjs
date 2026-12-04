import { readFileSync } from 'node:fs';
import { expect, test, visit } from './fixtures.mjs';

const statsPath = '/api/assets/stats';
const assetsPath = '/api/assets';
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', statsPath, assetsPath]);
const assets = [
    {
        id: 'library-catalog', host: '河畔馆藏正本', ip: '192.0.2.14', domain: 'riverside-catalogue.example.test',
        protocol: 'catalog', source: '馆藏登记', last_seen_at: '2026-11-02T08:00:00Z'
    },
    { id: 'library-archive', host: '河畔馆藏附录', protocol: 'archive', source: '馆藏登记' }
];
const stats = {
    total: 20, protocols: [{ name: 'catalog', count: 5 }, { name: 'archive', count: 0 }],
    coverage: { scanned: 15, scanned_30d: 11, never_scanned: 4, stale: 3, rate: 75 },
    observation: { observed: 6, total: 20, rate: 30 }
};
test.use({ appPermissions: ['auth:self', 'asset:read'], reducedMotion: 'reduce' });

for (const [width, locale, theme] of [[1440, 'zh-CN', 'light'], [390, 'zh-CN', 'dark'], [390, 'ar-SA', 'light']]) {
    test(`${width}px ${locale} ${theme}: passive library summary text keeps its presentation`, async ({ page, mockApi }, info) => {
        const rtl = locale === 'ar-SA';
        if (rtl) await page.addInitScript(() => {
            const get = Storage.prototype.getItem;
            Storage.prototype.getItem = function (key) {
                return key === 'csai_lang' ? 'ar-SA' : get.call(this, key);
            };
        });
        const dictionary = JSON.parse(readFileSync(new URL(`../../static/i18n/${locale}.json`, import.meta.url), 'utf8'));
        await page.clock.setFixedTime(new Date('2026-11-04T08:00:00Z'));
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.route('**/*', route => {
            const request = route.request(), { pathname } = new URL(request.url());
            if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
            mockApi.unexpected.push(`Unexpected request in asset overview text test: ${request.method()} ${pathname}`);
            return route.abort();
        });
        mockApi.respond('GET', statsPath, { json: stats });
        mockApi.respond('GET', assetsPath, { json: { assets, total: assets.length } });
        const main = await visit(page, 'asset-overview');
        await expect(page.locator('html')).toHaveAttribute('dir', rtl ? 'rtl' : 'ltr');
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

        const heading = key => dictionary.assets[key];
        const section = title => main.locator('.cs-section-card').filter({ has: page.getByText(title, { exact: true }) });
        const protocol = section(heading('protocolDistribution'));
        const coverage = section(heading('scanCoverage'));
        const observations = section('观察覆盖');
        const table = main.getByRole('table', { name: heading('recentAssets') || '最近资产', exact: true });
        const rows = assets.map(asset => table.getByRole('row').filter({ hasText: asset.host }));
        const lastSeen = heading('lastSeen');
        const lastSeenIndex = await table.getByRole('columnheader', { name: lastSeen, exact: true })
            .evaluate(header => header.cellIndex);
        const cards = [
            [protocol, heading('protocolKinds').replace('{{count}}', '2')],
            [coverage, heading('coverageMeta').replace('{{scanned}}', '15').replace('{{total}}', '20')],
            [observations, '6 / 20']
        ];
        const text = (root, value) => root.getByText(value, { exact: true });
        const samples = cards.map(([root, value]) => [text(root.locator('.cs-card-extra'), value), value, 'muted']);
        for (const [index, [name, count, percent]] of [['catalog', 5, 25], ['archive', 0, 0]].entries()) {
            const row = protocol.locator('.asset-overview-bar-row').nth(index);
            samples.push([text(row.locator('.asset-overview-bar-label'), name), name, 'caption']);
            const value = `${count} · ${percent}%`;
            samples.push([text(row.locator('.asset-overview-bar-value'), value), value, 'muted']);
            await expect(row.getByRole('progressbar', { name })).toHaveAttribute('aria-valuenow', String(percent));
        }
        for (const [root, value, percentage] of [[coverage, heading('overallCoverage'), 75], [observations, '已有观察证据', 30]]) {
            samples.push([text(root.locator('.asset-overview-coverage'), value), value, 'muted']);
            await expect(root.getByRole('progressbar', { name: value })).toHaveAttribute('aria-valuenow', String(percentage));
        }
        for (const [index, [key, value]] of [['scannedAssets', '15'], ['recentlyScanned', '11'], ['neverScanned', '4'], ['staleScans', '3']].entries()) {
            const item = coverage.locator('.asset-overview-coverage-item').nth(index);
            samples.push([text(item, heading(key)), heading(key), 'muted'], [text(item, value), value, 'strong']);
        }
        const detail = `${assets[0].ip} · ${assets[0].domain}`;
        const time = dictionary.common.daysAgo.replace('{{n}}', '2');
        samples.push(
            [text(rows[0].locator('.asset-overview-target'), detail), detail, 'muted'],
            [text(rows[0].getByRole('cell').nth(lastSeenIndex), time), time, 'caption'],
            [text(rows[1].locator('.asset-overview-target'), '—'), '—', 'muted'],
            [text(rows[1].getByRole('cell').nth(lastSeenIndex), '—'), '—', 'caption']
        );

        await page.evaluate(() => document.fonts.ready.then(() => true));
        const layout = [];
        const plain = theme === 'dark' ? 'rgb(232, 237, 246)' : 'rgb(25, 36, 56)';
        const muted = theme === 'dark' ? 'rgb(146, 159, 181)' : 'rgb(115, 127, 147)';
        for (const [node, value, kind] of samples) {
            await expect(node).toBeVisible();
            const geometry = await node.evaluate(el => {
                const area = el.closest('.cs-section-card').getBoundingClientRect();
                const rect = el.getBoundingClientRect();
                const style = getComputedStyle(el);
                const round = number => Math.round(number * 10) / 10;
                return {
                    box: [rect.x - area.x, rect.y - area.y, rect.width, rect.height].map(round),
                    font: [style.fontSize, style.lineHeight, style.fontWeight, style.color]
                };
            });
            const font = kind === 'strong' ? ['14px', '20px', '600'] : ['12px', '16px', '400'];
            expect(geometry.font, value).toEqual([...font, kind === 'muted' ? muted : plain]);
            layout.push({ value, ...geometry });
        }
        const scroller = main.locator('.cs-table-scroll');
        const scroll = await scroller.evaluate(el => ({ width: el.clientWidth, content: el.scrollWidth, overflowX: getComputedStyle(el).overflowX }));
        if (width === 390) {
            expect(scroll.content).toBeGreaterThan(scroll.width);
            expect(scroll.overflowX).toMatch(/auto|scroll/);
        }
        await info.attach('summary-layout', { body: JSON.stringify({ layout, scroll }), contentType: 'application/json' });
        await info.attach('summary-cards', { body: await main.locator('.asset-overview-columns').screenshot(), contentType: 'image/png' });
        await info.attach('summary-table', { body: await scroller.screenshot(), contentType: 'image/png' });
        expect([...new Set(mockApi.calls('GET', statsPath).map(call => call.query))]).toEqual(['?days=30']);
        const recent = mockApi.calls('GET', assetsPath);
        expect(recent.length).toBeGreaterThan(0);
        for (const call of recent) expect(Object.fromEntries(new URLSearchParams(call.query))).toEqual({
            page: '1', page_size: '10', sort_by: 'last_seen_at', sort_order: 'desc'
        });
        expect(mockApi.writes()).toEqual([]);
        await expect(page).toHaveURL(/#\/asset-overview$/);
    });
}
