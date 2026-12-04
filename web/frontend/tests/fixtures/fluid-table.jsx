import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FluidDataTable } from '../../src/components/fluid/FluidDataTable';
import { I18nProvider } from '../../src/lib/i18n';

const records = [{ code: 'a-17', title: '橙色笔记' }, { code: 'b-29', title: '蓝色笔记' }];

function Example() {
    const [keys, setKeys] = useState([]);
    const [opened, setOpened] = useState('');
    const [action, setAction] = useState('');
    const [refresh, setRefresh] = useState(0);
    return (
        <>
            <FluidDataTable
                label="普通资料列表"
                dataSource={records}
                pagination={false}
                rowKey={record => record.code}
                onRefresh={() => setRefresh(value => value + 1)}
                rowSelection={{ selectedRowKeys: keys, onChange: setKeys, getLabel: record => record.title }}
                onRow={record => ({ onClick: () => setOpened(record.code) })}
                columns={[
                    { title: '名称', dataIndex: 'title' },
                    { title: '操作', key: 'action', render: (_, record) => (
                        <button type="button" onClick={() => setAction(record.code)}>标记</button>
                    ) }
                ]}
            />
            <div role="status" aria-label="选中标识">{keys.join(',') || '无'}</div>
            <div role="status" aria-label="打开标识">{opened || '无'}</div>
            <div role="status" aria-label="操作标识">{action || '无'}</div>
            <div role="status" aria-label="刷新次数">{refresh}</div>
        </>
    );
}

export function mount(root) {
    createRoot(root).render(<I18nProvider><Example /></I18nProvider>);
}

const pageRecords = [
    { id: 'paper-a', title: '纸质笔记', description: '普通资料说明' },
    { id: 'paper-b', title: '会议纪要', description: '普通会议说明' },
    { id: 'paper-c', title: '只读样本', description: '此行不可选', disabled: true }
];

function SelectionExample() {
    const [keys, setKeys] = useState(['other-page']);
    const [titles, setTitles] = useState([]);
    const [opened, setOpened] = useState('');
    return (
        <>
            <FluidDataTable
                label="资料分页示例"
                dataSource={pageRecords}
                pagination={{ currentPage: 1, total: 6, pageSize: 3, showSizeChanger: false }}
                scroll={{ x: 920 }}
                rowSelection={{
                    selectedRowKeys: keys,
                    getLabel: record => record.title,
                    getCheckboxProps: record => ({ disabled: record.disabled }),
                    onChange: (nextKeys, rows) => { setKeys(nextKeys); setTitles(rows.map(row => row.title)); }
                }}
                onRow={record => ({ onClick: () => setOpened(record.title) })}
                columns={[
                    { title: '名称', dataIndex: 'title', width: 260 },
                    { title: '说明', dataIndex: 'description', width: 430 },
                    { title: '操作', key: 'action', width: 170, render: (_, record) => (
                        <button type="button" onClick={() => setOpened(record.id)}>查看资料</button>
                    ) }
                ]}
            />
            <div role="status" aria-label="选中标识">{keys.join(',')}</div>
            <div role="status" aria-label="选中记录">{titles.join(',') || '无'}</div>
            <div role="status" aria-label="操作记录">{opened || '无'}</div>
        </>
    );
}

export function mountSelection(root) {
    createRoot(root).render(<I18nProvider><SelectionExample /></I18nProvider>);
}
