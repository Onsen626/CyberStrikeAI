import { expect, label, test } from './fixtures.mjs';

test.use({ authenticated: false, reducedMotion: 'reduce' });
const fixture = '/static/app/tests/components/storage-archive-report.html';
const message = '书目：书目一；书目二；书目三 / 地图：图册一；图册二；图册三';

for (const [kind, width, colorScheme] of [['preview', 1440, 'light'], ['finished', 390, 'dark']]) {
    test(`${kind} renders a read-only report with three warning entries per category`, { tag: width === 390 ? ['@mobile'] : [] }, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        await page.goto(fixture + '?kind=' + kind);
        const finished = kind === 'finished';
        const main = page.getByRole('main');
        await expect(main.getByText(label(finished ? 'settingsStorage.cleanDone' : 'settingsStorage.previewTitle'), { exact: true })).toBeVisible();
        await expect(main.getByText(finished ? '8' : '12', { exact: true }).first()).toBeVisible();
        await expect(main.getByText(finished ? '2.0 KB' : '3.0 KB', { exact: true })).toBeVisible();
        await expect(main.getByText('37 毫秒', { exact: true })).toBeVisible();
        const alert = main.getByRole('alert');
        await expect(alert).toHaveText(message);
        await expect(alert.getByRole('button')).toHaveCount(0);
        await expect(main.getByText(/书目四|图册四/)).toHaveCount(0);
        await expect(alert).toHaveCSS('height', finished ? '64px' : '44px');
        await info.attach('report-layout', { body: JSON.stringify(await alert.evaluate(el => {
            const { x, y, width, height } = el.getBoundingClientRect(), css = getComputedStyle(el);
            return { x, y, width, height, background: css.backgroundColor, border: css.borderWidth };
        })), contentType: 'application/json' });
        expect(mockApi.requests).toEqual([]);
    });
}

test('a warning-free report has no alert', async ({ page, mockApi }) => {
    await page.goto(fixture + '?kind=clear');
    await expect(page.getByText(label('settingsStorage.previewTitle'), { exact: true })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(mockApi.requests).toEqual([]);
});
