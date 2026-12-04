import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const script = fileURLToPath(new URL('../scripts/ui-inventory.mjs', import.meta.url));
const run = path => execFileSync(process.execPath, [path], { encoding: 'utf8' });

test('published inventory covers all 29 pages and matches current sources', () => {
    const output = run(script);
    assert.equal(output.split('\n').filter(line => line.startsWith('| `')).length, 29);
    const doc = readFileSync(new URL('../../../docs/zh-CN/fluid-controls-inventory.md', import.meta.url), 'utf8');
    assert.ok(doc.endsWith(output), 'regenerate the page table after changing UI imports');
});

test('inventory credits both implementations of a conditional drawer and separates confirmation imports', t => {
    const dir = mkdtempSync(join(tmpdir(), 'ui-inventory-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    mkdirSync(join(dir, 'scripts'));
    const pages = join(dir, 'src/pages');
    mkdirSync(pages, { recursive: true });
    const fixtureScript = join(dir, 'scripts/ui-inventory.mjs');
    copyFileSync(script, fixtureScript);
    writeFileSync(join(pages, 'registry.js'), "notes: lazy(() => import('./notes'))");
    writeFileSync(join(pages, 'record-filter.jsx'), "import { Input as Filter, Select } from '@douyinfe/semi-ui';\nexport default () => <Filter />;");
    writeFileSync(join(pages, 'note-link.jsx'), "import { toastSuccess } from '../components/ui';\nexport const NoteLink = () => <a onClick={() => toastSuccess('done')}>Note</a>;");
    writeFileSync(join(pages, 'local-panels.js'), 'export const unusedHelper = 1;');
    writeFileSync(join(pages, 'notes.jsx'), `
        import RecordFilter from './record-filter';
        import { NoteLink } from './note-link';
        import { Details as RecordDetails, unusedHelper } from './local-panels';
        import { SideSheet as Legacy } from '@douyinfe/semi-ui';
        import { FluidDrawer } from '../components/fluid/Drawer';
        import { GraphNodeCard } from '../components/graph-card';
        import { toastSuccess, confirmAction } from '../components/ui';
        import { useFluidConfirmation } from '../components/fluid/Confirmation';
        const Panel = readOnly ? FluidDrawer : Legacy;
        export const view = <Panel><GraphNodeCard /><RecordFilter /><RecordDetails /><NoteLink /></Panel>;
    `);
    const report = run(fixtureScript);
    const cells = report.split('\n').find(s => s.startsWith('| \`notes\`')).split('|').map(s => s.trim());
    assert.equal(cells[2], '`Input`、`SideSheet`');
    assert.equal(cells[3], '`GraphNodeCard`');
    assert.equal(cells[4], '`FluidDrawer`');
    assert.match(cells[8], /\(\.\.\/\.\.\/web\/frontend\/src\/pages\/notes\.jsx\)/);
    assert.match(cells[8], /\(\.\.\/\.\.\/web\/frontend\/src\/pages\/record-filter\.jsx\)/);
    assert.doesNotMatch(cells[8], /local-panels/);
    assert.equal(cells[6], '`NoteLink`、`RecordDetails`、`RecordFilter`');
    const entries = report.split('\n').filter(line => line.startsWith('- [`record-filter.jsx`]'));
    const link = report.split('\n').find(line => line.startsWith('- [`note-link.jsx`]'));
    assert.ok(link, 'native controls and feedback imports need a file location');
    assert.match(link, /原生：`a`；提示与确认函数：`toastSuccess`$/);
    assert.equal(entries.length, 1);
    assert.match(entries[0], /Semi：`Input`$/);
    assert.equal(cells[7], '`confirmAction`、`toastSuccess`、`useFluidConfirmation`');
});

test('the source index locates controls in their actual modules', () => {
    const report = run(script);
    const sourceLine = report.split('\n').find(line => line.startsWith('- [`knowledge-management/KnowledgeBodyField.jsx`]'));
    assert.ok(sourceLine, 'the textarea should have a file-specific entry');
    assert.match(sourceLine, /Fluid：`Textarea`/);
    assert.doesNotMatch(sourceLine, /FluidDataTable|FormInput/, 'controls from the parent page must not leak into the field');
});

test('the shell and shared adapters identify their own controls without crediting each page for them', () => {
    const lines = run(script).split('\n');
    const line = file => lines.find(s => s.startsWith('- [`' + file + '`]')) || '';
    assert.doesNotMatch(line('layout/AppLayout.jsx'), /Semi：.*`Nav`/);
    assert.doesNotMatch(line('layout/AppLayout.jsx'), /`SideSheet`/);
    assert.match(line('layout/AppLayout.jsx'), /Fluid：.*`FluidDrawer`/);
    assert.match(line('components/fluid/FluidDataTable.jsx'), /Fluid：.*`Checkbox`/);
    assert.match(line('components/fluid/forms/CompactSwitch.jsx'), /Base UI：`Switch.Root`、`Switch.Thumb`/);
    const row = lines.find(s => s.startsWith('| `knowledge-management`'));
    assert.doesNotMatch(row, /Switch.Thumb|SideSheet/);
});

test('the published inventory locates the shared controls rendered by both application entry modules', () => {
    const entries = run(script).split('\n');
    const entry = file => entries.find(line => line.startsWith('- [`' + file + '`]')) || '';
    assert.match(entry('App.jsx'), /Fluid：`FluidConfirmationProvider`、`Loading`、`StatusPage`/);
    assert.match(entry('main.jsx'), /Semi：`ConfigProvider`；Fluid：`FluidToastHost`/);
});

test('direct Base UI and Radix controls retain their separate entries in the page inventory', () => {
    const rows = run(script).split('\n');
    const route = id => rows.find(row => row.startsWith('| `' + id + '`'));
    const source = path => rows.find(row => row.startsWith('- [`' + path + '`]'));
    assert.match(route('asset-overview'), /Base UI：.*`Radio\.Root`/);
    assert.match(route('settings'), /Base UI：.*`Tabs\.Tab`/);
    assert.match(source('settings/SettingsTabs.jsx'), /Base UI：.*`Tabs\.Root`/);
    assert.match(source('components/fluid/Drawer.jsx'), /Radix UI：.*`DialogPrimitive\.Content`/);
});

test('each inventory route has a verification disposition and auditable evidence or an open gap', () => {
    const routes = run(script).split('\n').filter(line => line.startsWith('| `'))
        .map(line => line.match(/^\| `([^\x60]+)`/)[1]);
    const docPath = new URL('../../../docs/zh-CN/fluid-page-verification.md', import.meta.url);
    assert.ok(existsSync(docPath), 'the page-level verification ledger is missing');
    const ledger = readFileSync(docPath, 'utf8');
    const rows = [...ledger.matchAll(/^\| `([^\x60]+)` \| (部分已验证|仅核对公共外壳|已验证普通控件) \| ([^|]+) \| ([^|\n]+) \| ([^|\n]+) \|$/gm)];
    assert.equal(new Set(routes).size, 29);
    assert.equal(rows.length, 29);
    assert.deepEqual(rows.map(([, page]) => page), routes);
    for (const [, page, status, evidence, gap, retained] of rows) {
        assert.ok(gap.trim(), page);
        const links = [...evidence.matchAll(/\]\(([^)]+)\)/g)];
        if (status !== '仅核对公共外壳') assert.ok(links.length, page);
        assert.ok(retained.trim(), page);
        const moreLinks = [...(gap + ' ' + retained).matchAll(/\]\(([^)]+)\)/g)];
        for (const [, link] of [...links, ...moreLinks]) assert.ok(existsSync(new URL(link, docPath)), page + ': ' + link);
    }
});

test('the four issue 10 criteria cover every original entry including both retired route IDs', () => {
    const doc = new URL('../../../docs/zh-CN/fluid-page-verification.md', import.meta.url);
    const ledger = readFileSync(doc, 'utf8');
    const matrix = ledger.split('<!-- issue10-criteria-start -->')[1]?.split('<!-- issue10-criteria-end -->')[0] || '';
    const rows = matrix.split('\n').filter(line => line.startsWith('| `'));
    const registered = run(script).split('\n').filter(line => line.startsWith('| `')).map(line => line.split('`')[1]);
    assert.equal(rows.length, 31);
    assert.deepEqual(rows.map(line => line.split('`')[1]).sort(), [...registered, 'tool-guard', 'mcp-monitor'].sort());
    for (const row of rows) {
        const cells = row.slice(1, -1).split('|').map(cell => cell.trim());
        assert.equal(cells.length, 5, row);
        assert.ok(cells.every(Boolean), row);
        const evidence = [...cells[1].matchAll(/\]\(([^)]+)\)/g)];
        assert.ok(evidence.length, cells[0]);
        for (const [, link] of evidence) assert.ok(existsSync(new URL(link, doc)), link);
    }
});
