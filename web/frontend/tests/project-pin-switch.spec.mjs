import { test, expect, visit, label } from './fixtures.mjs';

const book = { id: 'book-project', name: '河岸图书馆编目', description: '春季图书资料', status: 'active', pinned: false };
const projectUrl = '/api/projects/' + book.id;
const title = label('projects.pinProject', '置顶项目（列表优先显示）');
const allowed = new Set(['/api/auth/validate', '/api/notifications/summary', '/api/projects', '/api/projects/dashboard-summary',
    projectUrl, projectUrl + '/stats']);
const readPaths = api => api.requests.map(r => r.path);

async function openSettings(page, mockApi, pinned) {
    await page.route('**/*', route => {
        const req = route.request(), path = new URL(req.url()).pathname;
        if (req.method() === 'GET' && (!path.startsWith('/api/') || allowed.has(path))) return route.fallback();
        mockApi.unexpected.push('Blocked ' + req.method() + ' ' + path);
        return route.abort();
    });
    const record = { ...book, pinned };
    mockApi.respond('GET', '/api/projects', { json: { projects: [record], total: 1 } });
    mockApi.respond('GET', '/api/projects/dashboard-summary', { json: { projects: [record] } });
    mockApi.respond('GET', projectUrl, { json: record });
    mockApi.respond('GET', projectUrl + '/stats', { json: {} });
    return (await visit(page, 'projects?id=' + book.id + '&tab=settings')).locator('.project-switch-row');
}

async function dimensions(row) {
    const track = row.locator('.semi-switch, .cs-record-switch');
    const thumb = track.locator('.semi-switch-knob, .cs-record-switch-thumb');
    return Promise.all([track, thumb].map(el => el.evaluate(n => {
        const { width, height } = n.getBoundingClientRect();
        return [width, height];
    })));
}

test.describe('writable project draft', () => {
    test.use({ appPermissions: ['auth:self', 'project:read', 'project:write'] });
    for (const [width, theme] of [[1440,'light'], [390,'dark']]) {
        test(width + ' ' + theme + ': only the switch changes the local pin draft', async ({ page, mockApi }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
            const row = await openSettings(page, mockApi, false);
            const toggle = row.getByRole('switch');
            const caption = row.getByText(title, { exact: true });
            await expect(toggle).toBeEnabled();
            await expect(toggle).toHaveAccessibleName(title);
            await expect(toggle).toHaveAttribute('aria-checked', 'false');
            expect(await dimensions(row)).toEqual([[40, 24], [18, 18]]);
            const before = readPaths(mockApi);
            await caption.click();
            await expect(toggle).toHaveAttribute('aria-checked', 'false');
            await toggle.press('Enter');
            await expect(toggle).toBeFocused();
            await expect(toggle).toHaveAttribute('aria-checked', 'false');
            await toggle.press('Space');
            await expect(toggle).toHaveAttribute('aria-checked', 'true');
            await expect(toggle).toBeFocused();
            await toggle.click({ position: { x: 3, y: 12 } });
            await expect(toggle).toHaveAttribute('aria-checked', 'false');
            await toggle.press('Space');
            await expect(toggle).toHaveAttribute('aria-checked', 'true');
            expect(readPaths(mockApi)).toEqual(before);

            await page.reload();
            await expect(toggle).toHaveAttribute('aria-checked', 'false');
            await expect(caption).toBeVisible();
            expect(mockApi.writes()).toEqual([]);
        });
    }
});

test.describe('read-only project draft', () => {
    test.use({ appPermissions: ['auth:self', 'project:read'] });
    test('pin state and size remain visible while the switch is disabled', async ({ page, mockApi }) => {
        const row = await openSettings(page, mockApi, true);
        const toggle = row.getByRole('switch');
        await expect(toggle).toBeDisabled();
        await expect(toggle).toHaveAccessibleName(title);
        await expect(toggle).toHaveAttribute('aria-checked', 'true');
        expect(await dimensions(row)).toEqual([[40, 24], [18, 18]]);
        const track = row.locator('.semi-switch, .cs-record-switch');
        const rect = await track.boundingBox();
        await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
        await expect(toggle).not.toBeFocused();
        await expect(toggle).toHaveAttribute('aria-checked', 'true');
        expect(mockApi.writes()).toEqual([]);
    });
});
