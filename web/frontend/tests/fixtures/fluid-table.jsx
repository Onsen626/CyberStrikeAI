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
