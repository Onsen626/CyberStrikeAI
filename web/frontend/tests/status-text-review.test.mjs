import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const registry = readFileSync(new URL('../src/pages/registry.js', import.meta.url), 'utf8');
const review = readFileSync(new URL('../../../docs/zh-CN/fluid-status-text-review.md', import.meta.url), 'utf8');

test('the status text review gives each registered route one explicit disposition', () => {
    const routes = [...registry.matchAll(/import\('\.[/]([^']+)'\)/g)].map(([, route]) => route);
    const rows = [...review.matchAll(/^\| `([\w-]+)` \| (共用与专用|专用|无适用文案) \| ([^|]+) \|$/gm)];
    assert.equal(routes.length, 31);
    assert.deepEqual(rows.map(([, route]) => route).sort(), routes.sort());
    for (const [, route, , reason] of rows) assert.ok(reason.trim(), route);
});

test('the human review has separate cells for light and dark on each required route', () => {
    const heading = '## 四页人工验收';
    assert.ok(review.includes(heading), 'the human review needs its own section');
    const table = review.split(heading)[1];
    const rows = [...table.matchAll(/^\| `([\w-]+)` \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gm)];
    assert.deepEqual(rows.map(([, route]) => route).sort(),
        ['chat', 'knowledge-retrieval-logs', 'settings', 'skills-management']);
    for (const [, route, light, dark, steps] of rows) {
        assert.ok(light.trim() && dark.trim() && steps.trim(), route);
    }
});
