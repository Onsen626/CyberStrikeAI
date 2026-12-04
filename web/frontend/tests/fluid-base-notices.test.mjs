import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the browser package ships the license text for the pinned Base UI runtime and its dependencies', () => {
    const notice = read('../../static/app/licenses/Fluid-Base-notices.txt');
    assert.equal(notice, read('../public/licenses/Fluid-Base-notices.txt'));
    const packages = JSON.parse(read('../package-lock.json')).packages;
    const queue = new Set(['@base-ui/react']);
    for (const name of queue) {
        const pkg = packages['node_modules/' + name];
        assert.ok(pkg, name);
        assert.ok(notice.includes(name + '@' + pkg.version + '\n' + read('../node_modules/' + name + '/LICENSE').trim()), name);
        for (const child of Object.keys(pkg.dependencies || {})) queue.add(child);
    }
});
