import { useFluidConfirmation } from '../../components/fluid/Confirmation';
import { FluidDataTable } from '../../components/fluid/FluidDataTable';
import { FluidDrawer } from '../../components/fluid/Drawer';
import { DisplayBadge } from '../../components/fluid/DisplayBadge';
import { RefreshCw, Search, Trash2 } from 'lucide-react';
import { Button as FluidButton } from '../../components/fluid/Button';
import { useLayoutEffect, useRef, useState } from 'react';
import { Tooltip } from '../../components/fluid/vendor/base/tooltip';
import { Input } from '../../components/fluid/forms/TextFields';
import './controls.css';
import { api } from '../../lib/http';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import { useResource } from '../../components/hooks';
import { ErrorBanner, JsonViewer, KeyValueList, PageHeader, SectionCard, toastError, toastSuccess } from '../../components/ui';
import { formatDateTime } from '../../lib/format';

function ConversationId({ value }) {
    const label = useRef(null);
    const [clipped, setClipped] = useState(false);
    useLayoutEffect(() => {
        const el = label.current;
        const measure = () => setClipped(el.scrollWidth > el.clientWidth);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [value]);

    return (
        <Tooltip content={value} className="retrieval-history-tooltip" forceOpen={clipped ? undefined : false}>
            <span ref={label} className="retrieval-history-muted retrieval-history-id">{value}</span>
        </Tooltip>
    );
}

export default function KnowledgeRetrievalLogsPage() {
    const t = useT();
    const confirmAction = useFluidConfirmation();
    const { hasPermission } = useAuth();
    const canDelete = hasPermission('knowledge:delete');
    const [conversationId, setConversationId] = useState('');
    const [limit, setLimit] = useState(50);
    const [detail, setDetail] = useState(null);

    const logs = useResource(
        () => api.get('/knowledge/retrieval-logs', { conversationId: conversationId || undefined, limit }),
        [conversationId, limit]
    );
    const rows = Array.isArray(logs.data?.logs) ? logs.data.logs : [];

    const remove = row => confirmAction({
        title: '删除该检索日志？',
        content: row.query || row.id,
        onOk: async () => {
            await api.del(`/knowledge/retrieval-logs/${encodeURIComponent(row.id)}`);
            toastSuccess('已删除');
            logs.reload();
        }
    });

    const columns = [
        {
            title: '检索语句', dataIndex: 'query', render: (value, record) => (
                <FluidButton variant="ghost" size="compact" className="retrieval-history-query" onClick={() => setDetail(record)}>
                    {value || '—'}
                </FluidButton>
            )
        },
        { title: '风险类型', dataIndex: 'riskType', width: 140, render: value => (value ? <DisplayBadge>{value}</DisplayBadge> : '—') },
        {
            title: '命中知识项', dataIndex: 'retrievedItems', width: 120,
            render: value => <span className="retrieval-history-muted">{Array.isArray(value) ? value.length : 0} 条</span>
        },
        { title: '会话', dataIndex: 'conversationId', width: 200, render: value => <ConversationId value={value || '—'} /> },
        { title: '时间', dataIndex: 'createdAt', width: 180, render: value => formatDateTime(value) },
        {
            title: '操作', width: 110, render: (_, record) => (
                <div className="retrieval-history-group">
                    <FluidButton variant="ghost" size="compact" onClick={() => setDetail(record)}>详情</FluidButton>
                    {canDelete && <FluidButton variant="destructive" size="icon-compact" style={{ width: 24, height: 24 }}
                        aria-label={t('common.delete', null, '删除')} onClick={() => remove(record)}>
                        <Trash2 aria-hidden="true" />
                    </FluidButton>}
                </div>
            )
        }
    ];

    return (
        <div>
            <PageHeader
                title={t('knowledge.retrievalLogsTitle', null, '检索历史')}
                description="记录智能体每次知识库检索的语句、命中项与会话，用于回溯回答依据。"
                extra={<FluidButton variant="secondary" leadingIcon={RefreshCw} onClick={() => logs.reload()} loading={logs.loading}>刷新</FluidButton>}
            />
            <SectionCard title={`检索记录（${rows.length}）`}>
                <ErrorBanner error={logs.error} onRetry={() => logs.reload()} />
                <FluidDataTable
                    label="检索记录"
                    columns={columns}
                    dataSource={rows}
                    rowKey="id"
                    loading={logs.loading}
                    pagination={false}
                    toolbar={(
                        <div className="retrieval-history-group">
                            <span className="retrieval-history-filter retrieval-history-conversation">
                                <Input placeholder="按会话 ID 过滤" value={conversationId}
                                    onChange={event => setConversationId(event.currentTarget.value)} />
                                <Search size={16} aria-hidden="true" />
                            </span>
                            <span className="retrieval-history-filter retrieval-history-limit">
                                <Input placeholder="条数" value={String(limit)}
                                    onChange={event => setLimit(Math.min(Math.max(Number(event.currentTarget.value) || 50, 1), 500))} />
                                <span aria-hidden="true">条</span>
                            </span>
                        </div>
                    )}
                />
            </SectionCard>
            <FluidDrawer footer={null} title="检索日志详情" visible={Boolean(detail)} onCancel={() => setDetail(null)} width={560}>
                {detail && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <KeyValueList items={[
                            { label: '日志 ID', value: detail.id },
                            { label: '检索语句', value: detail.query },
                            { label: '风险类型', value: detail.riskType || '—' },
                            { label: '会话 ID', value: detail.conversationId || '—' },
                            { label: '消息 ID', value: detail.messageId || '—' },
                            { label: '时间', value: formatDateTime(detail.createdAt) }
                        ]} />
                        <JsonViewer value={detail.retrievedItems || []} title="命中知识项" />
                    </div>
                )}
            </FluidDrawer>
        </div>
    );
}
