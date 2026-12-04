import { test, expect } from '@playwright/test';

for (const reducedMotion of ['no-preference', 'reduce']) {
    test(`Home preserves the reading position and End resumes following appended text (${reducedMotion})`, async ({ page, baseURL }) => {
        const origin = new URL(baseURL).origin;
        const blocked = [];
        await page.route('**/*', route => {
            const url = new URL(route.request().url());
            if (url.origin === origin && url.pathname.startsWith('/static/app/') && route.request().method() === 'GET') return route.continue();
            blocked.push(url.href);
            return route.abort();
        });
        await page.emulateMedia({ reducedMotion });
        await page.goto('/static/app/tests/message-scroll/index.html');
        const list = page.getByRole('region', {name: '馆藏目录'});
        const top = () => list.evaluate(el => el.scrollTop);
        const gap = () => list.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop);
        const append = page.getByRole('button', {name: '追加一行'});
        await expect(list.getByText('馆藏条目 60', {exact:true})).toBeInViewport();
        await expect.poll(gap).toBe(0);
        await list.press('Home');
        await expect.poll(top).toBe(0);
        await list.press('End');
        await expect.poll(gap).toBe(0);
        // Append without moving focus from the reading pane.
        await append.evaluate(el => el.click());
        await expect(list.getByText('馆藏条目 61', {exact:true})).toBeAttached();
        await expect.poll(gap).toBe(0);
        await list.press('Home');
        await expect.poll(top).toBe(0);
        await append.evaluate(el => el.click());
        await expect(list.getByText('馆藏条目 62', {exact:true})).toBeAttached();
        await expect(list.getByText('馆藏条目 1', {exact:true})).toBeInViewport();
        await expect.poll(top).toBe(0);
        expect(blocked).toEqual([]);
    });
}
