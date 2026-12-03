import { test, expect } from '@playwright/test';

async function openShell(page, baseURL, user, theme) {
    const session = { user, token: 'mock-reader', expiresAt: new Date(Date.now() + 3600000).toISOString(), roles: [], permissions: [] };
    const requests = [];
    await page.addInitScript(({ session, theme }) => {
        localStorage.setItem('cyberstrike-auth', JSON.stringify(session));
        localStorage.setItem('cyberstrike-theme', theme);
        localStorage.setItem('csai_lang', 'zh-CN');
    }, { session, theme });
    await page.route('**/*', async route => {
        const req = route.request(), url = new URL(req.url());
        if (url.origin !== new URL(baseURL).origin) return route.abort();
        if (!url.pathname.startsWith('/api/')) return route.continue();
        const key = req.method() + ' ' + url.pathname + url.search;
        requests.push(key);
        if (key === 'GET /api/auth/validate') return route.fulfill({ json: session });
        if (key === 'GET /api/notifications/summary?limit=80&lang=zh-CN') return route.fulfill({ json: { items: [], unreadCount: 0 } });
        return route.abort();
    });
    await page.goto('./#/avatar-example');
    const actions = page.getByRole('banner').locator('.cs-header-actions');
    await expect(actions.getByRole('button')).toHaveCount(4);
    return { actions, trigger: actions.getByRole('button', { name: '用户菜单', exact: true }), requests };
}

for (const [theme, user, initial, name, mobile] of [
    ['light', { display_name: '读书小组', username: 'reader' }, '读', '读书小组', false],
    ['dark', { display_name: '', username: 'library' }, 'L', 'library', false],
    ['light', {}, 'A', 'admin', false],
    ['dark', { display_name: '读书小组' }, '读', '读书小组', true],
]) {
    test(`${theme} ${name} ${mobile ? 'mobile' : 'desktop'} account display and keyboard`, async ({ page, baseURL }) => {
        if (mobile) await page.setViewportSize({ width: 390, height: 780 });
        const { actions, trigger, requests } = await openShell(page, baseURL, user, theme);
        const avatar = trigger.locator('.cs-user-avatar, .semi-avatar');
        await expect(avatar).toHaveText(initial);
        await expect(trigger.locator('.cs-user-name')).toHaveText(name);
        await expect(trigger.locator('.cs-user-name')).toBeVisible({ visible: !mobile });
        await expect(page.locator('body')).toHaveAttribute('theme-mode', theme);
        await expect(avatar).toHaveCSS('width', '24px');
        await expect(avatar).toHaveCSS('height', '24px');
        await expect(avatar).toHaveCSS('border-radius', '50%');
        await expect(avatar).toHaveCSS('background-color', theme === 'dark' ? 'rgb(29, 117, 219)' : 'rgb(101, 178, 252)');
        await expect(avatar).toHaveCSS('color', 'rgb(255, 255, 255)');
        const glyph = avatar.locator('.semi-avatar-label');
        const text = await glyph.count() ? glyph : avatar;
        await expect(text).toHaveCSS('font-size', '10px');
        await expect(text).toHaveCSS('line-height', '15px');
        await expect(text).toHaveCSS('font-weight', '600');
        const boxes = await actions.getByRole('button').evaluateAll(buttons => buttons.map(button => {
            const { left, right, y, height } = button.getBoundingClientRect();
            return { left, right, center: y + height / 2 };
        }));
        for (let i = 1; i < boxes.length; i++) {
            expect(boxes[i].left - boxes[i - 1].right).toBe(4);
            expect(boxes[i].center).toBe(boxes[0].center);
        }
        await page.evaluate(() => document.fonts.ready);
        await actions.screenshot({ path: test.info().outputPath('header-actions.png'), animations: 'disabled' });
        await trigger.focus();
        await page.keyboard.press('ArrowDown');
        const menu = page.getByRole('menu', { name: '用户菜单' });
        await expect(menu.getByRole('menuitem', { name: '修改密码' })).toBeFocused();
        await expect(menu.getByRole('menuitem')).toHaveCount(3);
        await expect(menu.getByRole('separator')).toHaveCount(1);
        await page.keyboard.press('Escape');
        await expect(trigger).toBeFocused();
        expect([...new Set(requests)].sort()).toEqual(['GET /api/auth/validate', 'GET /api/notifications/summary?limit=80&lang=zh-CN']);
        if (!mobile) {
            await expect(actions).not.toHaveClass(/semi-space/, { timeout: 500 });
            await expect(avatar).toHaveClass(/cs-user-avatar/);
        } else {
            await expect(avatar).toHaveClass(/semi-avatar/);
        }
    });
}
