import { expect, test, visit } from './fixtures.mjs';

const examples = [
    ['workflows', '.workflow-toolbar .semi-input-wrapper:has(svg[aria-label="search"])'],
    ['roles-management', '.roles-catalog-search .cs-record-search'],
    ['asset-library', '.asset-library-filter-search']
];

test.describe('search field leading inset', () => {
    for (const [route, selector] of examples) {
        test(`${route} leaves room before the search icon and text`, async ({ page }, info) => {
            const main = await visit(page, route);
            const field = main.locator(selector);
            await expect(field).toBeVisible();
            const measured = await field.evaluate(container => {
                const icon = container.querySelector('svg');
                const input = container.querySelector('input');
                const start = container.getBoundingClientRect().left;
                return {
                    iconStart: icon.getBoundingClientRect().left - start,
                    textStart: input.getBoundingClientRect().left - start +
                        parseFloat(getComputedStyle(input).paddingInlineStart)
                };
            });
            expect(measured.iconStart, JSON.stringify(measured)).toBeGreaterThanOrEqual(11.5);
            expect(measured.iconStart).toBeLessThanOrEqual(13.5);
            expect(measured.textStart).toBeGreaterThanOrEqual(32);
            await field.screenshot({ path: info.outputPath('search-field.png'), animations: 'disabled' });
            await field.locator('input').focus();
            await expect(field.locator('input')).toBeFocused();
        });
    }

    test('the held knowledge page keeps the original search spacing', async ({ page }) => {
        const main = await visit(page, 'knowledge-management');
        const field = main.locator('.cs-record-search');
        await expect(field).toBeVisible();
        expect(await field.evaluate(element => element.querySelector('svg').getBoundingClientRect().left -
            element.getBoundingClientRect().left)).toBeCloseTo(8, 0);
    });
});
