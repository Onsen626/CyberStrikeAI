import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

test('page inventory distinguishes shared confirmation imports and includes shared graph components', () => {
    const script = fileURLToPath(new URL('../scripts/ui-inventory.mjs', import.meta.url));
    const output = execFileSync(process.execPath, [script], { encoding: 'utf8' });
    const rows = output.split('\n').filter(line => line.startsWith('| `'));
    assert.equal(rows.length, 31);
    const cells = id => rows.find(line => line.startsWith('| `' + id + '` |')).split('|').map(s => s.trim());
    const feedback = cells('knowledge-retrieval-logs').at(-2);
    assert.match(feedback, /`useFluidConfirmation`/);
    assert.match(feedback, /`toastSuccess`/);
    assert.doesNotMatch(feedback, /`confirmAction`/);
    assert.match(cells('platform-rbac').at(-2), /`confirmAction`/);
    assert.match(cells('projects')[3], /`GraphNodeCard`/);
});
