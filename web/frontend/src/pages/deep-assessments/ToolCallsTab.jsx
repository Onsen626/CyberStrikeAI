import { useState } from 'react';
import { Button, Space, Typography } from '@douyinfe/semi-ui';
import { api } from '../../lib/http';
import { useT } from '../../lib/i18n';
import { useResource } from '../../components/hooks';
import { SectionCard, DataTable, ErrorBanner, KeyValueList, JsonViewer, StatusTag, Drawer } from '../../components/ui';
import { parseMaybeJson, statusText } from './labels';

const { Text } = Typography;
const MAX_RECEIPT_CHARS = 200000;

const receiptValue = value => (
    typeof value === 'string' && value.length > MAX_RECEIPT_CHARS
        ? `${value.slice(0, MAX_RECEIPT_CHARS)}\n…（已截断 ${value.length - MAX_RECEIPT_CHARS} 字符）`
        : parseMaybeJson(value)
);

export default function ToolCallsTab({ id, reloadToken }) {
    const t = useT();
    const [offset, setOffset] = useState(0);
    const [receipt, setReceipt] = useState(null);
    // This endpoint selects deep_assessment_calls by task_id before pagination.
    const receipts = useResource(() => api.get(`/deep-assessments/${id}/receipts`, { offset }), [id, offset, reloadToken]);
    const receiptRows = receipts.data?.receipts || [];

    const receiptColumns = [
        {
            title: t('deepAssessments.status', null, '状态'),
            dataIndex: 'status',
            width: 110,
            render: value => <StatusTag status={value} label={statusText(t, value)} />
        },
        {
            title: '工具',
            dataIndex: 'tool',
            width: 200,
            render: (value, record) => (
                <div className="assessment-list-name">
                    <Text strong>{value || '—'}</Text>
                    <Text type="tertiary" size="small" className="assessment-ellipsis">{record.id}</Text>
                </div>
            )
        },
        {
            title: '来源意图',
            dataIndex: 'step_id',
            width: 160,
            render: value => value || '—'
        },
        {
            title: '执行 ID',
            dataIndex: 'execution_id',
            render: value => value ? <Text type="tertiary" ellipsis={{ showTooltip: true }}>{value}</Text> : '—'
        },
        {
            title: '操作',
            width: 90,
            render: (_, record) => (
                <Button size="small" theme="borderless" onClick={() => setReceipt(record)}>查看</Button>
            )
        }
    ];

    return (
        <div className="assessment-tab">
            <SectionCard title="工具调用" description="当前任务已保存的执行回执。">
                <ErrorBanner error={receipts.error} onRetry={() => receipts.reload()} />
                <DataTable
                    columns={receiptColumns}
                    dataSource={receiptRows}
                    rowKey="id"
                    loading={receipts.loading}
                    pagination={false}
                    onRow={record => ({ onClick: () => setReceipt(record), style: { cursor: 'pointer' } })}
                    emptyText="暂无工具调用"
                />
                <div className="assessment-pager">
                    <Space>
                        <Button size="small" disabled={offset === 0} onClick={() => setOffset(value => Math.max(0, value - 50))}>
                            {t('deepAssessments.previous', null, '上一页')}
                        </Button>
                        <Text type="tertiary">本页 {receiptRows.length} 条</Text>
                        <Button size="small" disabled={!receipts.data?.has_more} onClick={() => setOffset(value => value + 50)}>
                            {t('deepAssessments.next', null, '下一页')}
                        </Button>
                    </Space>
                </div>
            </SectionCard>
            <Drawer
                visible={Boolean(receipt)}
                onCancel={() => setReceipt(null)}
                title={receipt ? `${receipt.tool || '回执'} · ${receipt.step_id || ''}` : '回执详情'}
                width={720}
                footer={null}
            >
                {receipt ? (
                    <div className="assessment-drawer">
                        <KeyValueList
                            columns={2}
                            items={[
                                { label: t('deepAssessments.status', null, '状态'), value: <StatusTag status={receipt.status} label={statusText(t, receipt.status)} /> },
                                { label: '回执 ID', value: receipt.id },
                                { label: '来源意图', value: receipt.step_id || '—' },
                                { label: '执行 ID', value: receipt.execution_id || '—' }
                            ]}
                        />
                        <section className="assessment-section">
                            <Text strong>调用参数</Text>
                            <JsonViewer title="arguments" value={receiptValue(receipt.arguments)} collapsed={false} />
                        </section>
                        <section className="assessment-section">
                            <Text strong>调用结果</Text>
                            <JsonViewer title="result" value={receiptValue(receipt.result)} collapsed />
                        </section>
                    </div>
                ) : null}
            </Drawer>
        </div>
    );
}
