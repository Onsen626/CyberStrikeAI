import { desktopCi } from './ci-scope.mjs';
import { test, expect, visit } from './fixtures.mjs';

test.use({ appPermissions: ['auth:self', 'knowledge:read', 'knowledge:write'] });

for (const fixed of [false, true]) {
    test('existing book body wraps on resize and remains editable; fixed = ' + fixed, async ({ page, mockApi }, testInfo) => {
        const content = Array.from({ length: 12 }, (_, i) => '书目' + i + '：' + '江南藏书目录'.repeat(5)).join('\n');
        const book = { id: 'book-a', category: '馆藏', title: '地方书目', content };
        mockApi.respond('GET', '/api/knowledge/items', { json: { items: [book], total: 1 } });
        const main = await visit(page, 'knowledge-management');
        if (fixed) await page.addStyleTag({ content: 'textarea { field-sizing: fixed !important; }' });
        await main.getByRole('row').filter({ hasText: book.title }).getByRole('button', { name: '编辑' }).click();
        const dialog = page.getByRole('dialog', { name: '编辑知识项' });
        const body = dialog.getByRole('textbox', { name: /内容/ });
        await expect(body).toHaveValue(content);
        const height = () => body.evaluate(el => el.offsetHeight);
        await expect.poll(height).toBe(250);
        const wide = await body.boundingBox();
        let narrow;
        if (!desktopCi) {
            await page.setViewportSize({ width: 360, height: 800 });
            await expect.poll(height).toBe(490);
            narrow = await body.boundingBox();
            expect(narrow.width).toBeLessThan(wide.width);
            await page.setViewportSize({ width: 1440, height: 1000 });
            await expect.poll(height).toBe(250);
        }
        await body.focus();
        await body.evaluate(el => el.setSelectionRange(el.value.length, el.value.length));
        await body.press('Enter');
        await expect(body).toHaveValue(content + '\n');
        await expect.poll(height).toBe(270);
        await body.fill(Array(36).fill('图书馆书目').join('\n'));
        await expect.poll(height).toBe(490);
        expect(await body.evaluate(el => { el.scrollTop = el.scrollHeight; return el.scrollTop; })).toBeGreaterThan(0);
        await body.fill('读书札记');
        await expect.poll(height).toBe(210);
        await testInfo.attach('book-body-widths', { body: JSON.stringify({ wide, narrow }), contentType: 'application/json' });
        await expect(body).toHaveAttribute('data-slot', 'textarea');
        await dialog.getByRole('button', { name: '取消' }).click();
        expect(mockApi.requests.every(r => r.method === 'GET')).toBe(true);
    });
}
