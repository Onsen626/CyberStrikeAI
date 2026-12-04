import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const src = fileURLToPath(new URL('../src/', import.meta.url));
function files(dir) {
    return readdirSync(dir, {withFileTypes:true}).flatMap(f => f.isDirectory() ? files(join(dir,f.name)) : [join(dir,f.name)]);
}
test('application icons have a single import boundary', () => {
    const direct = files(src).filter(f => /\.[jt]sx?$/.test(f) && !f.includes('/components/icons/'))
        .filter(f => /from\s*['"](?:lucide-react|@douyinfe\/semi-icons|@tabler\/icons-react)['"]/.test(readFileSync(f,'utf8')));
    assert.deepEqual(direct, []);
});
