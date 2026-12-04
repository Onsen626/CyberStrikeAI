import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../src/', import.meta.url));
function files(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
        entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]);
}
test('UI styles and vendor defaults use tokens for blue hues', () => {
    const offenders = [];
    for (const path of files(src).filter(path => path.endsWith('.css') || path.includes('/vendor/'))) {
        for (const [, raw] of readFileSync(path, 'utf8').matchAll(/#([\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})\b/ig)) {
            const hex = raw.length <= 4 ? [...raw].map(c => c + c).join('') : raw;
            const [r, g, b] = hex.match(/../g).slice(0, 3).map(n => parseInt(n, 16));
            const range = Math.max(r, g, b) - Math.min(r, g, b);
            const hue = b === Math.max(r, g, b) && range ? 240 + 60 * (r - g) / range : 0;
            if (hue >= 196 && hue <= 250 && range > 12) offenders.push(path.slice(src.length) + ': #' + raw);
        }
    }
    assert.deepEqual(offenders, []);
});
