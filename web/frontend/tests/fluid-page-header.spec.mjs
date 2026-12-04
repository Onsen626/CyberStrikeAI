import { readFileSync } from 'node:fs';
import { expect, test, UI_PERMISSIONS, visit } from './fixtures.mjs';

test.use({ appPermissions: [...UI_PERMISSIONS, 'skills:write', 'asset:write', 'knowledge:write'] });

const pages = [
    { id: 'skills-management', title: '技能管理', description: '技能以目录形式存放在技能根目录，SKILL.md 描述触发条件与用法。', actions: ['刷新', '新建技能'], read: '/api/skills' },
    { id: 'asset-library', title: '资产库', actions: ['刷新', '批量导入', '新增资产'], read: '/api/assets' },
    { id: 'knowledge-management', title: '知识管理', description: '知识条目会参与智能体检索；修改后需要重建索引才能生效。', actions: ['刷新', '构建索引', '全量重建', '新增知识'], read: '/api/knowledge/items' }
];

for (const width of [1440, 390]) {
    test.describe(`PageHeader at ${width}px`, () => {
        test.use({ viewport: { width, height: 900 } });
        for (const { id, title, description, actions, read } of pages) {
            test(id, async ({ page, mockApi }) => {
                const header = (await visit(page, id)).locator('header.cs-page-header');
                const copy = header.locator(':scope > .cs-page-header-main:first-child');
                const heading = copy.locator('.cs-page-title:first-child');
                await expect(heading).toHaveText(title);
                await expect(heading).toBeInViewport({ ratio: 1 });
                const desc = copy.locator('.cs-page-title + .cs-page-desc');
                if (description) {
                    await expect(desc).toHaveText(description);
                    await expect(desc).toBeInViewport({ ratio: 1 });
                } else {
                    await expect(copy.locator('.cs-page-desc')).toHaveCount(0);
                }

                const buttons = header.locator('.cs-page-header-main + .cs-page-header-extra').getByRole('button');
                await expect(buttons).toHaveCount(actions.length);
                for (const [index, name] of actions.entries()) {
                    const button = buttons.nth(index);
                    await expect(button).toHaveAccessibleName(new RegExp(name + '$'));
                    await expect(button).toBeInViewport({ ratio: 1 });
                    if (index) await page.keyboard.press('Tab');
                    else await button.focus();
                    await expect(button).toBeFocused();
                }
                const before = mockApi.calls('GET', read).length;
                await buttons.first().click();
                await expect.poll(() => mockApi.calls('GET', read).length).toBeGreaterThan(before);
                expect(mockApi.writes()).toEqual([]);
                await expect(copy.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
                if (description) await expect(copy.getByRole('paragraph')).toHaveText(description);
            });
        }

        test('long directory title wraps inside the text section', async ({ page }) => {
            const title = 'ExampleDirectory'.repeat(15);
            const dictionary = JSON.parse(readFileSync(new URL('../../static/i18n/zh-CN.json', import.meta.url)));
            await page.route('**/static/i18n/zh-CN.json', route => route.fulfill({
                json: { ...dictionary, skills: { ...dictionary.skills, managementTitle: title } }
            }));
            const header = (await visit(page, 'skills-management')).locator('.cs-page-header');
            const heading = header.locator('.cs-page-title');
            await expect(heading).toHaveText(title);
            const metrics = await heading.evaluate(el => {
                const range = document.createRange();
                range.selectNodeContents(el);
                const lines = [...range.getClientRects()];
                const main = el.parentElement.getBoundingClientRect();
                const extra = el.parentElement.nextElementSibling.getBoundingClientRect();
                return {
                    wrapped: new Set(lines.map(rect => rect.top)).size > 1,
                    fits: lines.every(rect => rect.left >= main.left - 1 && rect.right <= main.right + 1),
                    sideBySide: main.right <= extra.left, stacked: main.bottom <= extra.top
                };
            });
            expect(metrics.wrapped).toBe(true);
            expect(metrics.fits).toBe(true);
            expect(width === 390 ? metrics.stacked : metrics.sideBySide).toBe(true);
        });
    });
}
