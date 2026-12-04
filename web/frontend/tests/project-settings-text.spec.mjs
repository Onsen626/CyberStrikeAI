import { test, expect, visit, label } from './fixtures.mjs';

const book = {
    id: 'library-project-draft', name: '河岸图书馆编目', description: '馆藏目录\n第一册',
    scope_json: '{"notes":"图书目录"}', status: 'active', pinned: false
};
const detail = '/api/projects/' + book.id;
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects',
    '/api/projects/dashboard-summary', detail, detail + '/stats']);
const nameLabel = label('projects.projectName', '项目名称');
const descriptionLabel = label('projects.projectDescription', '项目描述');

async function openSettings(page, mockApi) {
    await page.route('**/*', route => {
        const request = route.request(), { pathname } = new URL(request.url());
        if (request.method() === 'GET' && (!pathname.startsWith('/api/') || allowed.has(pathname))) return route.fallback();
        mockApi.unexpected.push(`Blocked ${request.method()} ${pathname}`);
        return route.abort('blockedbyclient');
    });
    mockApi.respond('GET', '/api/projects', { json: { projects: [book], total: 1 } });
    mockApi.respond('GET', '/api/projects/dashboard-summary', { json: { projects: [book] } });
    mockApi.respond('GET', detail, { json: book });
    mockApi.respond('GET', detail + '/stats', { json: {} });
    const main = await visit(page, 'projects?id=' + book.id + '&tab=settings');
    return main.locator('.cs-section-card').filter({
        has: page.getByText(label('projects.settingsIntroTitle', '项目设置'), { exact: true })
    });
}

function selectFields(page, panel) {
    const field = caption => panel.locator('.project-form-field').filter({ has: page.getByText(caption, { exact: true }) });
    const name = field(nameLabel).getByRole('textbox');
    const description = field(descriptionLabel).getByRole('textbox');
    const count = value => field(descriptionLabel).getByText(`${value.length}/4000`, { exact: true });
    return { name, description, count };
}

async function metrics(control) {
    return control.evaluate(el => {
        const field = el.closest('.project-form-field');
        const frame = el.closest('.semi-input-wrapper, .semi-input-textarea-wrapper, .project-settings-text-frame') || el;
        const origin = field.getBoundingClientRect();
        const bounds = node => {
            const { x, y, width, height } = node.getBoundingClientRect();
            return [x - origin.x, y - origin.y, width, height].map(Math.round);
        };
        const style = getComputedStyle(el), frameStyle = getComputedStyle(frame);
        return {
            frame: bounds(frame), control: bounds(el),
            style: [style.fontSize, style.lineHeight, style.padding, style.resize, style.color],
            frameStyle: [frameStyle.backgroundColor, frameStyle.borderTopColor, frameStyle.borderRadius]
        };
    });
}

test.afterEach(async ({ mockApi }) => {
    expect(mockApi.requests.filter(req => req.method !== 'GET' || !allowed.has(req.path))).toEqual([]);
    expect(mockApi.writes()).toEqual([]);
});

test.describe('writable book project draft', () => {
    test.use({ appPermissions: ['auth:self', 'project:read', 'project:write'] });

    for (const [width, theme] of [[1440, 'light'], [390, 'dark']]) {
        test(`${width}px ${theme}: labels, size, keyboard and soft description count stay intact`, async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme: theme });
            const panel = await openSettings(page, mockApi);
            const { name, description, count } = selectFields(page, panel);
            await expect(panel.getByText(nameLabel, { exact: true })).toBeVisible();
            await expect(panel.getByText(descriptionLabel, { exact: true })).toBeVisible();
            await expect(name).toHaveAccessibleName(nameLabel);
            await expect(description).toHaveAccessibleName(descriptionLabel);
            await expect(description).toHaveAccessibleDescription(`${book.description.length}/4000`);
            await expect(name).toBeEnabled();
            await expect(name).toHaveValue(book.name);
            await expect(description).toBeEnabled();
            await expect(description).toHaveValue(book.description);
            await expect(description).toHaveAttribute('rows', '3');
            await expect(description).toHaveAttribute('placeholder', label('projects.editDescriptionPlaceholder', '客户/任务备注、协作说明、联系人…'));
            await expect(name).not.toHaveAttribute('maxlength');
            await expect(description).not.toHaveAttribute('maxlength');
            const scope = panel.locator('textarea[rows="8"]');
            await expect(scope).toHaveValue(book.scope_json);
            const initial = await Promise.all([metrics(name), metrics(description)]);
            console.log('field metrics', width, JSON.stringify(initial));
            const [nameWidth, descriptionWidth] = width === 1440 ? [393, 798] : [324, 324];
            expect(initial[0].frame).toEqual([0, 22, nameWidth, 32]);
            expect(initial[0].control).toEqual([1, 23, nameWidth - 2, 30]);
            expect(initial[1].frame).toEqual([0, 22, descriptionWidth, 96]);
            expect(initial[1].control).toEqual([1, 23, descriptionWidth - 2, 70]);
            await expect(count(book.description)).toBeVisible();

            const reads = mockApi.requests.length;
            await name.focus();
            await name.press('End');
            await page.keyboard.insertText('的本地草稿');
            await expect(name).toHaveValue(book.name + '的本地草稿');
            await name.press('Tab');
            await expect(panel.getByRole('combobox')).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(name).toBeFocused();
            await count(book.description).click();
            await expect(description).toBeFocused();
            await description.press('ControlOrMeta+End');
            await description.press('Enter');
            await page.keyboard.insertText('新增一行');
            const shortDraft = book.description + '\n新增一行';
            await expect(description).toHaveValue(shortDraft);
            await expect(count(shortDraft)).toBeVisible();
            await description.press('Tab');
            await expect(panel.getByRole('button', { name: label('projects.formatJson', '格式化'), exact: true })).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(description).toBeFocused();

            const limit = '书'.repeat(4000);
            await description.fill(limit);
            await expect(count(limit)).toBeVisible();
            const normal = await count(limit).evaluate(el => getComputedStyle(el).color);
            const longDraft = '书'.repeat(3999) + '📚';
            await description.fill(longDraft);
            await expect(description).toHaveValue(longDraft);
            await expect(count(longDraft)).toBeVisible();
            await expect(description).toHaveAccessibleDescription('4001/4000');
            await expect(count(longDraft)).not.toHaveCSS('color', normal);
            console.log('counter color', width, normal, await count(longDraft).evaluate(el => getComputedStyle(el).color));
            expect((await metrics(description)).frame).toEqual(initial[1].frame);
            await expect(scope).toHaveValue(book.scope_json);
            expect(mockApi.requests).toHaveLength(reads);
            await page.reload();
            await expect(name).toHaveValue(book.name);
            await expect(description).toHaveValue(book.description);
            await expect(count(book.description)).toBeVisible();
            await expect(scope).toHaveValue(book.scope_json);
        });
    }
});

test.describe('read-only book project', () => {
    test.use({ appPermissions: ['auth:self', 'project:read'] });

    test('the original values and counter stay visible, but the fields stay out of keyboard focus', async ({ page, mockApi }) => {
        const panel = await openSettings(page, mockApi);
        const { name, description, count } = selectFields(page, panel);
        await expect(name).toBeDisabled();
        await expect(description).toBeDisabled();
        await expect(name).toHaveValue(book.name);
        await expect(description).toHaveValue(book.description);
        await expect(count(book.description)).toBeVisible();
        await expect(panel.getByRole('button', { name: label('projects.saveSettings', '保存更改'), exact: true })).toBeDisabled();
        await name.evaluate(el => el.focus());
        await expect(name).not.toBeFocused();
        const counter = count(book.description);
        await counter.scrollIntoViewIfNeeded();
        const { x, y, width, height } = await counter.boundingBox();
        await page.mouse.click(x + width / 2, y + height / 2);
        await expect(description).not.toBeFocused();
        console.log('read-only metrics', JSON.stringify(await Promise.all([metrics(name), metrics(description)])));
    });
});
