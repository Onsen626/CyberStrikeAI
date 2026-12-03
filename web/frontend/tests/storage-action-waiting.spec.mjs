import { expect, test } from './fixtures.mjs';

const fixture = '/static/app/tests/components/storage-action-button.html';
test.use({ authenticated: false, reducedMotion: 'reduce' });

async function observe(page, mode, disabled = false) {
    await page.goto(`${fixture}?mode=${mode}${disabled ? '&disabled' : ''}`);
    const button = page.getByRole('button', { name: '书目归档', exact: true });
    const previous = page.getByRole('button', { name: '前一项', exact: true });
    const next = page.getByRole('button', { name: '后一项', exact: true });
    const output = page.locator('output');
    const isFocused = () => button.evaluate(el => document.activeElement === el);
    await expect(output).toHaveText('0');
    const samples = [];
    for (const [phase, waiting] of [['before', false], ['waiting', true], ['after', false]]) {
        await page.evaluate(waiting => {
            window.dispatchEvent(new CustomEvent('book-fixture-wait', { detail: waiting }));
        }, waiting);
        await expect(page.locator('[data-waiting]')).toHaveAttribute('data-waiting', String(waiting));
        const focusOnChange = await isFocused();
        const { x, y, width, height } = await button.boundingBox();
        const pointerEvents = await button.evaluate(el => getComputedStyle(el).pointerEvents);
        await previous.focus();
        await page.keyboard.press('Tab');
        const tab = await isFocused();
        if (!tab) await expect(next).toBeFocused();
        const activate = async action => {
            const before = Number(await output.textContent());
            await action();
            return Number(await output.textContent()) - before;
        };
        const enter = await activate(() => page.keyboard.press('Enter'));
        const space = await activate(() => page.keyboard.press('Space'));
        const pointer = await activate(() => page.mouse.click(x + width / 2, y + height / 2));
        await button.focus();
        samples.push({ phase, focusOnChange, tab, enter, space, pointer, pointerEvents, busy: await button.getAttribute('aria-busy'),
            focusable: await isFocused(), enabled: await button.isEnabled(), width, height });
    }
    return samples;
}

test('compares passive book button activation before, during and after waiting', async ({ page, mockApi }, info) => {
    const legacy = await observe(page, 'legacy');
    const native = await observe(page, 'native');
    const current = await observe(page, 'current');
    await info.attach('book-button-observations', { body: JSON.stringify({ legacy, native, current }), contentType: 'application/json' });
    expect(legacy[1]).toMatchObject({
        focusOnChange: false, tab: true, enter: 1, space: 1, pointer: 0, focusable: true, enabled: true,
        pointerEvents: 'none', width: 104, height: 32
    });
    expect(native[1]).toMatchObject({ tab: false, enter: 0, space: 0, focusable: false, enabled: false });
    expect(current).toEqual(legacy.map(sample => ({ ...sample, busy: sample.phase === 'waiting' ? 'true' : null })));
    expect(mockApi.requests).toEqual([]);
});

test('original disabled permission still blocks every activation', async ({ page, mockApi }) => {
    const current = await observe(page, 'current', true);
    for (const sample of current) expect(sample).toMatchObject({
        tab: false, enter: 0, space: 0, pointer: 0, focusable: false, enabled: false, busy: null, width: 80, height: 32
    });
    expect(mockApi.requests).toEqual([]);
});
