import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FluidDataTable } from '../../src/components/fluid/FluidDataTable';
import { I18nProvider } from '../../src/lib/i18n';

const entries = Array.from({ length: 241 }, (_, i) => ({ id: i + 1, name: '目录条目 ' + (i + 1) }));
function Directory() {
    const [phase, setPhase] = useState('initial');
    const [selected, setSelected] = useState([]);
    return <>
        {['ready', 'refresh', 'empty'].map(value => <button key={value} onClick={() => setPhase(value)}>{value}</button>)}
        <FluidDataTable label="模拟目录" loading={phase === 'initial' || phase === 'refresh'}
            columns={[{ title: '名称', dataIndex: 'name' }]}
            dataSource={['initial', 'empty'].includes(phase) ? [] : entries}
            emptyText="目录为空"
            rowSelection={{ selectedRowKeys: selected, onChange: setSelected, getLabel: row => row.name,
                getCheckboxProps: row => ({ disabled: row.id === 2 }) }}
            pagination={{ client: true, pageSize: 10, showQuickJumper: true }} />
    </>;
}

export function mount(host) {
    createRoot(host).render(<I18nProvider><Directory /></I18nProvider>);
}
