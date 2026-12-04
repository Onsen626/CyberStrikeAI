/*
 * Static review aid for the route migration. Traverses page-local source imports,
 * including cross-page imports, but does not inline shared components.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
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

// Route totals include child modules; this index keeps the controls belonging to each file separate.
const moduleIndex = new Map();

const srcRoot = resolve(frontend, 'src');
const shellIndex = new Map();
function collect(entry, sharedSource = false) {
    const root = sharedSource ? srcRoot : pagesRoot;
    const index = sharedSource ? shellIndex : moduleIndex;
    const seen = new Set();
    const locations = new Set();
    const semi = new Set();
    const shared = new Set();
    const fluid = new Set();
    const native = new Set();
    const custom = new Set();
    const feedback = new Set();
    const base = new Set();
    const radix = new Set();

    function read(file) {
        if (!file || seen.has(file)) return;
        seen.add(file);
        const source = readFileSync(file, 'utf8');
        const tags = names(source);
        if (tags.length) locations.add(relative(root, file));
        const known = new Set();
        const localKinds = new Map([semi, shared, fluid, native, feedback, base, radix].map(kind => [kind, new Set()]));
        function record(kind, name) {
            kind.add(name);
            localKinds.get(kind).add(name);
        }
        // Attribute a rendered conditional alias to the two possible components.
        for (const [, alias, left, right] of source.matchAll(/\bconst\s+([A-Z]\w*)\s*=\s*\w+\s*\?\s*([A-Z]\w*)\s*:\s*([A-Z]\w*)\s*;/g)) {
            if (!tags.includes(alias)) continue;
            known.add(alias);
            tags.push(left, right);
        }
        for (const [, bindings, specifier] of source.matchAll(/\bimport\s+([\w\s{},*$]+?)\s+from\s+['"]([^'"]+)['"]/g)) {
            const pageLocal = specifier.startsWith('.') && resolve(dirname(file), specifier).startsWith(pagesRoot + sep);
            const imports = bindings.replace(/[{}]/g, '').split(',').map(value => value.trim()).filter(Boolean);
            const importedPath = specifier.startsWith('.') ? relative(srcRoot, resolve(dirname(file), specifier)) : '';
            const classified = specifier === '@douyinfe/semi-ui' ? semi
                : /^components\/(?:ui|graph-card)(?:\.jsx)?$/.test(importedPath) ? shared
                // DrawerSelect supplies a portal host to Semi; it does not replace the widget.
                : /^components\/fluid\/forms\/DrawerSelect(?:\.jsx)?$/.test(importedPath) ? shared
                : importedPath.startsWith('components/fluid/') ? fluid
                : specifier.startsWith('@base-ui/react/') ? base
                : specifier.startsWith('@radix-ui/') ? radix : null;
            for (const item of imports) {
                const [original, local = original] = item.split(/\s+as\s+/);
                if ((/\/components\/ui(?:\.jsx)?$/.test(specifier) &&
                    ['confirmAction', 'useConfirmDelete', 'toastError', 'toastWarning', 'toastSuccess'].includes(original)) ||
                    (/\/components\/fluid\/Confirmation(?:\.jsx)?$/.test(specifier) && original === 'useFluidConfirmation')) {
                    record(feedback, original);
                    locations.add(relative(root, file));
                }
                known.add(local);
                if (pageLocal && /^[A-Z]/.test(local)) {
                    for (const tag of tags) if (tag === local || tag.startsWith(local + '.')) custom.add(tag);
                }
                if (!classified) continue;
                for (const tag of tags) {
                    if (tag === local || tag.startsWith(local + '.')) record(classified, (original === '*' ? local : original) + tag.slice(local.length));
                }
                for (const [, fields, from] of source.matchAll(/\b(?:const|let)\s+\{([^{}]+)\}\s*=\s*(\w+)\s*;/g)) {
                    if (from !== local) continue;
                    for (const field of fields.split(',')) {
                        const [member, alias = member] = field.split(':').map(part => part.trim());
                        if (tags.includes(alias)) {
                            known.add(alias);
                            record(classified, original + '.' + member);
                        }
                    }
                }
            }
            if (specifier.startsWith('.')) {
                const child = resolve(dirname(file), specifier);
                if (!sharedSource && child.startsWith(pagesRoot + sep)) read(findModule(child));
            }
        }
        for (const tag of tags) {
            if (nativeControls.has(tag)) record(native, tag);
            else if (/^[A-Z]/.test(tag) && !known.has(tag.split('.')[0]) && !tag.startsWith('Icon')) custom.add(tag);
        }
        const groups = [...localKinds.values()].map((items, i) =>
            items.size ? ['Semi', '共享', 'Fluid', '原生', '提示与确认函数', 'Base UI', 'Radix UI'][i] + '：' + display(items) : null).filter(Boolean);
        if (groups.length) index.set(relative(root, file), groups);
    }

    read(findModule(entry));
    if (!seen.size) throw new Error('Missing source for ' + relative(frontend, entry));
    const links = [...locations].sort().map(file => `[\`${file}\`](../../web/frontend/src/pages/${file})`);
    const primitives = [[base, 'Base UI'], [radix, 'Radix UI']]
        .filter(([items]) => items.size).map(([items, name]) => name + '：' + display(items));
    return [...[semi, shared, fluid, native, custom, feedback].map(display), links.join('、') || '—', primitives.join('；') || '—'];
}

console.log('<!-- Generated by: node web/frontend/scripts/ui-inventory.mjs -->');
console.log('| 页面 | 直接使用的 Semi 控件 | 项目共享控件 | 直接使用的 Fluid 控件 | 原生交互元素 | 本地组合候选 | 导入的公共提示与确认函数 | 对应的页面源码 | 直接使用的基础组件 |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [id, entry] of routes) console.log('| ' + ['`' + id + '`', ...collect(entry)].join(' | ') + ' |');

console.log('\n### 按源文件查找控件\n');
console.log('下列每行列出该文件直接渲染的 Semi、共享、Fluid、原生控件、Base UI 和 Radix UI 基础组件，并列出导入的公共提示与确认函数。多个页面引用同一文件时只列一次。条件分支可能只显示其中一种控件；此处记录源码位置，浏览器验证结果见上文。\n');
for (const file of [...moduleIndex.keys()].sort()) {
    console.log(`- [\`${file}\`](../../web/frontend/src/pages/${file}) — ${moduleIndex.get(file).join('；')}`);
}

console.log('\n### 公共外壳与共享组件内部使用的控件\n');
console.log('每个位置单独列出直接使用的控件。页面通过外壳或公共组件继承的实现不重复计入页面表格；本清单不包括第三方组件的内部源码。\n');
function indexSharedDirectory(dir) {
    if (!existsSync(dir)) return;
    for (const item of readdirSync(dir, { withFileTypes: true })) {
        const file = resolve(dir, item.name);
        if (item.isDirectory() && item.name !== 'vendor') indexSharedDirectory(file);
        else if (item.isFile() && /\.[jt]sx$/.test(item.name)) collect(file, true);
    }
}
for (const name of ['App.jsx', 'main.jsx']) {
    const entry = resolve(srcRoot, name);
    if (existsSync(entry)) collect(entry, true);
}
for (const dir of ['layout', 'components']) indexSharedDirectory(resolve(srcRoot, dir));
for (const [file, groups] of [...shellIndex].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) {
    console.log(`- [\`${file}\`](../../web/frontend/src/${file}) — ${groups.join('；')}`);
}
