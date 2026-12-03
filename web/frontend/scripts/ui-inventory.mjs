/*
 * Static review aid for the route migration. Traverses page-local source imports,
 * including cross-page imports, but does not inline shared components.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = fileURLToPath(new URL('../', import.meta.url));
const pagesRoot = resolve(frontend, 'src/pages');
const registry = readFileSync(resolve(pagesRoot, 'registry.js'), 'utf8');
const routes = [...registry.matchAll(/^\s*(?:'([^']+)'|([\w-]+)):\s*lazy\(\(\) => import\('\.(\/[^']+)'\)\)/gm)]
    .map(([, quoted, bare, entry]) => [quoted || bare, resolve(pagesRoot, '.' + entry)]);
if (!routes.length || routes.length !== new Set(routes.map(([id]) => id)).size) {
    throw new Error('Invalid or empty route inventory');
}

const names = source => [...source.matchAll(/<([A-Za-z][\w.]*)\b/g)].map(match => match[1]);
const display = set => [...set].sort().map(name => '`' + name + '`').join('、') || '—';
const nativeControls = new Set(['a', 'button', 'input', 'select', 'textarea', 'details', 'summary', 'form', 'dialog', 'canvas']);

function findModule(base) {
    return ['', '.jsx', '.js', '.tsx', '.ts', '/index.jsx', '/index.js', '/index.tsx', '/index.ts']
        .map(suffix => base + suffix).find(path => /\.[jt]sx?$/.test(path) && existsSync(path) && statSync(path).isFile());
}

function collect(entry) {
    const seen = new Set();
    const locations = new Set();
    const semi = new Set();
    const shared = new Set();
    const fluid = new Set();
    const native = new Set();
    const custom = new Set();
    const feedback = new Set();

    function read(file) {
        if (!file || seen.has(file)) return;
        seen.add(file);
        const source = readFileSync(file, 'utf8');
        const tags = names(source);
        if (tags.length) locations.add(relative(pagesRoot, file));
        const known = new Set();
        // Attribute a rendered conditional alias to the two possible components.
        for (const [, alias, left, right] of source.matchAll(/\bconst\s+([A-Z]\w*)\s*=\s*\w+\s*\?\s*([A-Z]\w*)\s*:\s*([A-Z]\w*)\s*;/g)) {
            if (!tags.includes(alias)) continue;
            known.add(alias);
            tags.push(left, right);
        }
        for (const [, bindings, specifier] of source.matchAll(/\bimport\s+([\w\s{},*$]+?)\s+from\s+['"]([^'"]+)['"]/g)) {
            const pageLocal = specifier.startsWith('.') && resolve(dirname(file), specifier).startsWith(pagesRoot + sep);
            const imports = bindings.replace(/[{}]/g, '').split(',').map(value => value.trim()).filter(Boolean);
            const classified = specifier === '@douyinfe/semi-ui' ? semi
                : /\/components\/(?:ui|graph-card)(?:\.jsx)?$/.test(specifier) ? shared
                : /\/components\/fluid\//.test(specifier) ? fluid : null;
            for (const item of imports) {
                const [original, local = original] = item.split(/\s+as\s+/);
                if ((/\/components\/ui(?:\.jsx)?$/.test(specifier) &&
                    ['confirmAction', 'useConfirmDelete', 'toastError', 'toastWarning', 'toastSuccess'].includes(original)) ||
                    (/\/components\/fluid\/Confirmation(?:\.jsx)?$/.test(specifier) && original === 'useFluidConfirmation')) {
                    feedback.add(original);
                    locations.add(relative(pagesRoot, file));
                }
                known.add(local);
                if (pageLocal && /^[A-Z]/.test(local)) {
                    for (const tag of tags) if (tag === local || tag.startsWith(local + '.')) custom.add(tag);
                }
                if (!classified) continue;
                for (const tag of tags) {
                    if (tag === local || tag.startsWith(local + '.')) classified.add(original + tag.slice(local.length));
                }
                for (const [, fields, from] of source.matchAll(/\b(?:const|let)\s+\{([^{}]+)\}\s*=\s*(\w+)\s*;/g)) {
                    if (from !== local) continue;
                    for (const field of fields.split(',')) {
                        const [member, alias = member] = field.split(':').map(part => part.trim());
                        if (tags.includes(alias)) {
                            known.add(alias);
                            classified.add(original + '.' + member);
                        }
                    }
                }
            }
            if (specifier.startsWith('.')) {
                const child = resolve(dirname(file), specifier);
                if (child.startsWith(pagesRoot + sep)) read(findModule(child));
            }
        }
        for (const tag of tags) {
            if (nativeControls.has(tag)) native.add(tag);
            else if (/^[A-Z]/.test(tag) && !known.has(tag.split('.')[0]) && !tag.startsWith('Icon')) custom.add(tag);
        }
    }

    read(findModule(entry));
    if (!seen.size) throw new Error('Missing source for ' + relative(frontend, entry));
    const links = [...locations].sort().map(file => `[\`${file}\`](../../web/frontend/src/pages/${file})`);
    return [...[semi, shared, fluid, native, custom, feedback].map(display), links.join('、') || '—'];
}

console.log('<!-- Generated by: node web/frontend/scripts/ui-inventory.mjs -->');
console.log('| 页面 | 直接使用的 Semi 控件 | 项目共享控件 | 直接使用的 Fluid 控件 | 原生交互元素 | 本地组合候选 | 导入的公共提示与确认函数 | 对应的页面源码 |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [id, entry] of routes) console.log('| ' + ['`' + id + '`', ...collect(entry)].join(' | ') + ' |');
