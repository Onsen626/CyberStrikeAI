import { expect, label, test, visit } from './fixtures.mjs';

const record = { id: 'library-status-draft', name: '阅览室书目编目', description: '虚构馆藏目录', pinned: false };
const detail = `/api/projects/${record.id}`;
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects',
    '/api/projects/dashboard-summary', detail, `${detail}/stats`]);
const statusLabel = label('projects.status', '状态');
const known = { active: '进行中', archived: '已归档' };

async function open(page, mockApi, status) {
    const project = { ...record, status };
    await page.route('**/api/**', route => {
        const req = route.request();
        const { pathname } = new URL(req.url());
        if (req.method() === 'GET' && allowed.has(pathname)) return route.fallback();
        mockApi.unexpected.push(`Blocked ${req.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/projects', { json: { projects: [project], total: 1 } });
    mockApi.respond('GET', '/api/projects/dashboard-summary', { json: {} });
    mockApi.respond('GET', detail, { json: project });
    mockApi.respond('GET', `${detail}/stats`, { json: {} });
    const main = await visit(page, `projects?id=${record.id}&tab=settings`);
    const panel = main.getByRole('tabpanel', { name: label('projects.tabSettings', '设置'), exact: true });
    await expect(panel.getByRole('textbox', { name: label('projects.projectName', '项目名称'), exact: true })).toHaveValue(record.name);
    return { panel, field: panel.getByRole('combobox') };
}

const option = (page, name) => page.getByRole('option').filter({ hasText: new RegExp(`^${name}$`) });

function currentOption(page) {
    return page.evaluate(() => {
        const active = document.activeElement;
        return document.getElementById(active?.getAttribute('aria-activedescendant'))?.textContent?.trim() ||
            (active?.getAttribute('role') === 'option' ? active.textContent.trim() : null);
    });
}

function observe(field) {
    return field.evaluate(el => {
        const box = el.getBoundingClientRect();
        const frame = el.closest('.project-form-field').getBoundingClientRect();
        const style = getComputedStyle(el);
        const round = n => Math.round(n * 100) / 100;
        return {
            box: [box.x - frame.x, box.y - frame.y, box.width, box.height].map(round),
            font: [style.fontSize, style.lineHeight, style.fontWeight, style.color],
            surface: [style.backgroundColor, style.borderTopColor, style.borderRadius],
            text: el.innerText.trim()
        };
    });
}

test.afterEach(async ({ mockApi }) => {
    expect(mockApi.requests.every(entry => entry.method === 'GET' && allowed.has(entry.path))).toBe(true);
    expect(mockApi.writes()).toEqual([]);
});

test.describe('project setting status draft', () => {
    test.use({ appPermissions: ['auth:self', 'project:read', 'project:write'] });

    for (const [width, colorScheme, initial, other] of [
        [1440, 'light', 'active', 'archived'], [390, 'dark', 'archived', 'active']
    ]) {
        test(`${width}px ${colorScheme}: keyboard, cancel, and pointer selection only change the draft`, async ({ page, mockApi }, info) => {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
            const { panel, field } = await open(page, mockApi, initial);
            await expect(field).toBeEnabled();
            await expect(field).toContainText(known[initial]);
            await page.evaluate(() => document.fonts.ready);
            const geometry = await observe(field);
            await info.attach('status-field-layout', { body: JSON.stringify(geometry), contentType: 'application/json' });
            console.log('project status layout', width, JSON.stringify(geometry));
            expect(geometry.box).toEqual([0, 22, width === 1440 ? 393 : 324, 32]);
            const before = mockApi.requests.length;
            const heading = panel.getByRole('textbox', { name: label('projects.projectName', '项目名称'), exact: true });
            await heading.focus();
            await page.keyboard.press('Tab');
            await expect(field).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(heading).toBeFocused();
            await page.keyboard.press('Tab');
            await page.keyboard.press('Enter');
            await expect(page.getByRole('listbox')).toBeVisible();
            await expect(page.getByRole('option')).toHaveText(Object.values(known));
            await expect(option(page, known[initial])).toHaveAttribute('aria-selected', 'true');
            console.log('status initial active', width, await currentOption(page));
            await expect.poll(() => currentOption(page)).toBe(known.active);
            await page.keyboard.press('ArrowDown');
            await expect.poll(() => currentOption(page)).toBe(known.archived);
            if (other === 'active') await page.keyboard.press('ArrowDown');
            await expect.poll(() => currentOption(page)).toBe(known[other]);
            await page.keyboard.press('Escape');
            await expect(page.getByRole('listbox')).toHaveCount(0);
            await expect(field).toBeFocused();
            await expect(field).toContainText(known[initial]);

            await page.keyboard.press('Enter');
            await expect(option(page, known[initial])).toHaveAttribute('aria-selected', 'true');
            console.log('status reopen active', width, await currentOption(page));
            await expect.poll(() => currentOption(page)).toBe(known[other]);
            await page.keyboard.press('Enter');
            await expect(page.getByRole('listbox')).toHaveCount(0);
            await expect(field).toBeFocused();
            await expect(field).toContainText(known[other]);
            await page.keyboard.press('Tab');
            await expect(panel.getByRole('switch')).toBeFocused();

            await field.click();
            await expect(option(page, known[other])).toHaveAttribute('aria-selected', 'true');
            await option(page, known[initial]).click();
            await expect(page.getByRole('listbox')).toHaveCount(0);
            await expect(field).toContainText(known[initial]);

            await field.click();
            await option(page, known[other]).click();
            await expect(field).toContainText(known[other]);
            expect(mockApi.requests).toHaveLength(before);
            await page.reload();
            await expect(field).toContainText(known[initial]);
            await expect(panel.getByRole('textbox', { name: label('projects.projectName', '项目名称'), exact: true })).toHaveValue(record.name);
        });
    }

    test('screen readers receive the visible field label', async ({ page, mockApi }) => {
        const { panel, field } = await open(page, mockApi, 'active');
        await expect(field).toHaveAccessibleName(statusLabel, { timeout: 1500 });
        const captionId = await field.getAttribute('aria-labelledby');
        expect(captionId).toBeTruthy();
        const caption = panel.getByText(statusLabel, { exact: true });
        expect(await caption.evaluate((el, id) => document.getElementById(id)?.contains(el), captionId)).toBe(true);
    });
});

for (const [width, colorScheme, color] of [
    [1440, 'light', 'rgba(36, 55, 88, 0.1)'], [390, 'dark', 'rgba(167, 184, 215, 0.12)']
]) {
    test(`${width}px ${colorScheme}: divider exposes a non-interactive section boundary`, async ({ page, mockApi }, info) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        const { panel } = await open(page, mockApi, 'active');
        const card = panel.locator('.project-danger-zone');
        const measure = await card.evaluate(el => {
            const previous = el.previousElementSibling;
            const divider = previous.querySelector('[role="separator"]') || previous;
            const style = getComputedStyle(divider);
            const bounds = divider.getBoundingClientRect();
            const section = el.getBoundingClientRect();
            const round = n => Math.round(n * 100) / 100;
            return {
                alignment: [round(bounds.left - section.left), round(bounds.width - section.width)],
                height: bounds.height, gapAfter: round(section.top - bounds.bottom),
                margin: [style.marginTop, style.marginBottom],
                color: divider.firstElementChild ? getComputedStyle(divider.firstElementChild).backgroundColor : style.borderBottomColor
            };
        });
        await info.attach('divider-layout', { body: JSON.stringify(measure), contentType: 'application/json' });
        console.log('project settings divider', width, JSON.stringify(measure));
        expect(measure).toEqual({ alignment: [0, 0], height: 1, gapAfter: 12, margin: ['12px', '12px'], color });
        const separator = panel.getByRole('separator');
        await expect(separator).toBeVisible({ timeout: 1500 });
        await expect(separator).not.toHaveAttribute('tabindex');
    });
}

test.describe('read-only project setting', () => {
    test.use({ appPermissions: ['auth:self', 'project:read'] });
    test('an archived project stays visible with no focus, popup or save', async ({ page, mockApi }) => {
        const { panel, field } = await open(page, mockApi, 'archived');
        await expect(field).toContainText(known.archived);
        await expect(field).toBeDisabled();
        await expect(panel.getByRole('button', { name: label('projects.saveSettings', '保存更改'), exact: true })).toBeDisabled();
        await page.getByRole('tab', { name: label('projects.tabSettings', '设置'), exact: true }).focus();
        await page.keyboard.press('Tab');
        await expect(field).not.toBeFocused();
        await field.scrollIntoViewIfNeeded();
        const bounds = await field.boundingBox();
        await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        await expect(page.getByRole('listbox')).toHaveCount(0);
        console.log('read-only status layout', JSON.stringify(await observe(field)));
    });

    for (const [incoming, displayed] of [['', known.active], ['catalog_hold', 'catalog_hold']]) {
        test(`display of read-only status ${incoming || 'empty'}`, async ({ page, mockApi }) => {
            const { field } = await open(page, mockApi, incoming);
            console.log('saved status fallback', incoming || '(empty)', JSON.stringify(await field.innerText()));
            await expect(field).toContainText(displayed);
            await expect(field).toBeDisabled();
        });
    }
});
