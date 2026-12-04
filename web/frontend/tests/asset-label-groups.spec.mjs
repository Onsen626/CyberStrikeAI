import { expect, label, test, visit } from './fixtures.mjs';

const tags = ['文学', '书目', '资料', '新版', '收藏', '借阅', '诗集', '散文'];
test.use({ appPermissions: ['auth:self', 'asset:read'] });
for (const [width, theme] of [[1280, 'light'], [390, 'dark']]) {
    test(width + ': book metadata keeps the first six labels and reveals the remainder', async ({page, mockApi}) => {
        await page.setViewportSize({width, height: 840});
        await page.emulateMedia({colorScheme: theme});
        const book = {id:'library-record', host:'图书馆藏', tags, protocol:'馆藏', port:23};
        mockApi.respond('GET', '/api/assets', {json:{assets:[book],total:1}});
        mockApi.respond('GET', '/api/assets/library-record/facts', {json:{facts:[]}});
        const main = await visit(page, 'asset-library');
        await main.getByRole('row').filter({hasText:book.host}).getByRole('button',{name:label('common.view','查看'),exact:true}).click();
        const dialog = page.getByRole('dialog');
        const values = dialog.getByRole('definition');
        const group = values.filter({hasText:'文学'});
        for (const tag of tags.slice(0,6)) await expect(group.getByText(tag,{exact:true})).toBeVisible();
        const extra = group.getByText('+2',{exact:true});
        await extra.hover();
        const tip = page.getByText('诗集、散文',{exact:true});
        await expect(tip).toBeVisible();
        await expect.poll(() => tip.evaluate(el => {
            const b = el.getBoundingClientRect();
            const front = document.elementFromPoint(b.x + b.width/2, b.y + b.height/2);
            return el.contains(front);
        }), { timeout: 1500 }).toBe(true);
        await dialog.getByRole('heading').first().hover();
        await expect(page.getByText('诗集、散文',{exact:true})).toBeHidden();
        const service = values.filter({hasText:':23'});
        const name = service.getByText('馆藏',{exact:true});
        const suffix = service.getByText(':23',{exact:true});
        await expect(suffix).toHaveCSS('font-size','12px');
        await expect(suffix).toHaveCSS('line-height','16px');
        await expect(name).toBeVisible();
        expect(mockApi.writes()).toEqual([]);
        await expect(group.locator('.semi-space')).toHaveCount(0,{timeout:500});
    });
}
