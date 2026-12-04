import { test, expect, visit } from './fixtures.mjs';

test('application typography loads both variable fonts from the application origin', async ({ page }) => {
    const requests = [];
    page.on('request', request => {
        if (request.resourceType() === 'font') requests.push(request.url());
    });
    await visit(page, 'skills-management');
    const result = await page.evaluate(async () => {
        const families = ['Inter Variable', 'Geist Mono'];
        const loaded = await Promise.all(families.map(async family =>
            (await document.fonts.load(`400 16px "${family}"`, 'Aa019')).map(face => face.status)));
        return { loaded, body: getComputedStyle(document.body).fontFamily, origin: location.origin };
    });
    expect(result.loaded).toEqual([['loaded'], ['loaded']]);
    expect(result.body.split(',')[0]).toContain('Inter Variable');
    expect(new Set(requests).size).toBeGreaterThanOrEqual(2);
    expect(requests.every(url => new URL(url).origin === result.origin)).toBe(true);
});
