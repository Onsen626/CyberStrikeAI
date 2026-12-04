import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../src/', import.meta.url);
const manifest = file => JSON.parse(readFileSync(new URL(file, root), 'utf8'));

test('locally adapted toggles and tabs match their recorded SHA-256 values', () => {
    for (const [folder, name] of [
        ['components/fluid/vendor/base', 'tabs'], ['components/fluid/vendor/base', 'checkbox'],
        ['pages/settings/sections/appearance', 'radio-group']
    ]) {
        const record = manifest(folder + '/SOURCE.' + name + '.json');
        const bytes = readFileSync(new URL(folder + '/' + name + '.tsx', root));
        assert.equal(createHash('sha256').update(bytes).digest('hex'), record.localFileSha256, name);
        assert.equal(record.registry, 'https://www.fluidfunctionalism.com/r/base/' + name + '.json', name);
        assert.match(record.registrySha256, /^[a-f0-9]{64}$/);
    }
});

test('drawer popup adapters match the local source files recorded for review', () => {
    const folder = 'components/fluid/vendor/base/';
    for (const [file, source] of [['tooltip.tsx', 'SOURCE.breadcrumb.json'], ['combobox.tsx', 'SOURCE.json'], ['select.tsx', 'SOURCE.json']]) {
        const actual = createHash('sha256').update(readFileSync(new URL(folder + file, root))).digest('hex');
        assert.equal(manifest(folder + source).localSha256?.[file], actual, file);
    }
});
