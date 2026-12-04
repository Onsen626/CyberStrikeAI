// Usage: node tests/audit-dates/check-fluid-time.mjs /path/to/base-date-picker.json
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { runInNewContext } from 'node:vm';

const bytes = readFileSync(process.argv[2]);
const source = JSON.parse(readFileSync(new URL('../../src/components/fluid/vendor/base/SOURCE.audit-date.json', import.meta.url)));
assert.equal(createHash('sha256').update(bytes).digest('hex'), source.registrySha256);
const core = JSON.parse(bytes).files.find(file => file.path === 'registry/default/date-picker-core.tsx').content;
// Evaluate only the pure parser, without importing any registry UI or dependency.
const parser = core.match(/^export function parseTime\([^]*?^}/m)?.[0];
assert.ok(parser);
const js = transformSync(parser.replace(/^export /, ''), { loader: 'ts' }).code;
const parseTime = runInNewContext(js + '; parseTime', {});
assert.equal(parseTime('23:59'), 1439);
const seconds = parseTime('23:59:59');
console.log('parseTime("23:59") = 1439; parseTime("23:59:59") =', seconds);
assert.notEqual(seconds, null, 'Audit time input must accept a seconds component');
