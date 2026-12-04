import { expect } from './fixtures.mjs';

// Sample the rendered strip: the selected background can be painted by a sibling.
export async function checkUnderline(page, list) {
    const selected = list.getByRole('tab', { selected: true });
    await page.evaluate(() => document.fonts.ready);
    const strip = await list.boundingBox();
    const box = await selected.boundingBox();
    const png = await list.screenshot({ animations: 'disabled', scale: 'css' });
    const pixels = await page.evaluate(async ({ src, x, y }) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + src;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const pixel = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data);
        return { active: pixel(x, y), empty: pixel(img.width - 2, y) };
    }, { src: png.toString('base64'), x: Math.floor(box.x - strip.x + box.width / 2), y: Math.round(box.y - strip.y + 8) });
    expect.soft(pixels.active, 'selected surface matches the empty strip').toEqual(pixels.empty);
    await expect(selected).toHaveCSS('border-bottom-style', 'solid');
    await expect(selected).toHaveCSS('border-bottom-width', '2px');
    await expect(selected).not.toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
    for (const tab of await list.getByRole('tab').all()) {
        const padding = await tab.evaluate(el => [getComputedStyle(el).paddingInlineStart, getComputedStyle(el).paddingInlineEnd]);
        expect.soft(Math.min(...padding.map(parseFloat)), 'space beside the label').toBeGreaterThanOrEqual(8);
    }
}
