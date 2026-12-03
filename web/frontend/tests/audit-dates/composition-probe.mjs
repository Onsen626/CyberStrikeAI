import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';

// Build only in memory. Use the reference project's installed dependencies and its
// documented alias for the hover highlight. All component source is local.
export async function buildProbe(reference, registryPath, example) {
    const bytes = await readFile(registryPath);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), '2aee5bf60bdbe65f08f17be4fd32f84a168092e1c00e529418f4575fd0ef3c66');
    const calendar = JSON.parse(bytes).files.find(f => f.path === 'registry/default/calendar.tsx').content;
    const source = calendar.replace('@/components/ui/fluid-hover-highlight', '@/components/fluid-hover-highlight');
    assert.equal(source.trim(), (await readFile(path.join(reference, 'components/ui/calendar.tsx'), 'utf8')).trim());
    const normalize = s => s.replaceAll('"@/lib/', '"./').trim();
    assert.equal(normalize(await readFile(path.join(reference, 'components/ui/input.tsx'), 'utf8')),
        normalize(await readFile(new URL('../../src/components/fluid/vendor/input.tsx', import.meta.url), 'utf8')));
    const result = await build({ absWorkingDir: reference, write: false, bundle: true, format: 'iife',
        jsx: 'automatic', alias: { '@': reference, ...(example === 'time-columns' ? {
            'local-fluid': fileURLToPath(new URL('../../src/components/fluid/vendor/', import.meta.url)),
            react: path.join(reference, 'node_modules/react'), 'react-dom': path.join(reference, 'node_modules/react-dom')
        } : {}) }, define: { 'process.env.NODE_ENV': '"production"' },
        stdin: { contents: await readFile(new URL(example === 'time-columns' ? './time-columns-fixture.jsx' : './composition-fixture.jsx', import.meta.url), 'utf8'),
            resolveDir: reference, loader: 'jsx' } });
    return result.outputFiles[0].text;
}
