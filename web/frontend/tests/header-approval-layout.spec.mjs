import { expect, label, test, visit } from './fixtures.mjs';

const center = box => box.y + box.height / 2;
const right = box => box.x + box.width;
const withinPixel = (actual, expected) => expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1);

for (const width of [1440, 901, 900, 390]) {
    test(`${width}px header icons, avatar and visible account name share a center line`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 844 });
        mockApi.respond('GET', '/api/notifications/summary', { json: { unreadCount: 3, items: [] } });
        await visit(page, 'hitl');
        await page.evaluate(() => document.fonts.ready);
        const actions = page.locator('.cs-header-actions');
        const buttons = [
            label('notifications.title'), 'zh-CN', label('theme.system'), label('nav.settings'), label('auth.userMenu', '用户菜单')
        ].map(name => actions.getByRole('button', { name, exact: true }));
        const [bell, language, theme, settings, account] = buttons;
        const badge = actions.locator('.cs-notification-count');
        await expect(badge).toHaveText('3');
        const icon = await bell.locator('svg').boundingBox();
        const bellButton = await bell.boundingBox();
        for (const [index, button] of buttons.entries()) {
            if (index) await page.keyboard.press('Tab');
            else await button.focus();
            await expect(button).toBeFocused();
            withinPixel(center(await button.boundingBox()), center(bellButton));
        }
        const name = account.locator('.cs-user-name');
        const visible = [bell, language, theme, settings].map(button => button.locator('svg'));
        visible.push(account.locator('.cs-user-avatar'));
        if (width > 900) {
            await expect(name).toBeVisible();
            visible.push(name);
        } else {
            await expect(name).toHaveCSS('display', 'none');
            expect(await name.boundingBox()).toBeNull();
        }
        const centers = await Promise.all(visible.map(async el => center(await el.boundingBox())));
        withinPixel(Math.max(...centers), Math.min(...centers));

        // Differences from the bell's edges, independent of viewport position.
        const count = await badge.boundingBox();
        withinPixel(count.y - icon.y, -12.5);
        withinPixel(right(count) - right(icon), 12);
        await expect(bell).toHaveAccessibleDescription('3');
    });
}

for (const width of [1440, 390]) {
    test(`${width}px approval heading reclaims description space and keeps the read-only refresh action`, async ({ page, mockApi }) => {
        await page.setViewportSize({ width, height: 844 });
        const main = await visit(page, 'hitl');
        const header = main.locator('.cs-page-header');
        const title = header.getByRole('heading', { level: 1, name: label('hitl.pageTitle') });
        const notice = header.getByText('当前账号只读，审批与保存操作已禁用。', { exact: true });
        const refresh = header.locator('.cs-page-header-extra').getByRole('button', { name: /刷新/ });
        await expect(header.locator('.cs-page-desc')).toHaveCount(0);
        await expect(notice).toBeVisible();
        await expect(refresh).toBeVisible();
        const [heading, info, button, tabs, frame] = await Promise.all(
            [title, notice, refresh, main.locator('.hitl-tabs'), header].map(el => el.boundingBox())
        );
        const css = await header.evaluate(el => ({
            textGap: parseFloat(getComputedStyle(el.firstElementChild).rowGap),
            actionGap: parseFloat(getComputedStyle(el).rowGap),
            below: parseFloat(getComputedStyle(el).marginBottom) + parseFloat(getComputedStyle(el.nextElementSibling).marginTop)
        }));
        withinPixel(info.y - heading.y - heading.height, css.textGap);
        if (width === 390) {
            withinPixel(button.x, heading.x);
            withinPixel(button.y - info.y - info.height, css.actionGap);
        } else {
            withinPixel(right(button), right(frame));
            withinPixel(center(button), (heading.y + info.y + info.height) / 2);
        }
        withinPixel(tabs.y - heading.y, Math.max(info.y + info.height, button.y + button.height) - heading.y + css.below);
        const reads = () => mockApi.calls('GET', '/api/hitl/pending').length;
        const before = reads();
        await refresh.click();
        await expect.poll(reads).toBeGreaterThan(before);
        expect(mockApi.writes()).toEqual([]);
    });
}
