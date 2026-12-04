/** 执行记录列表：筛选、分页、批量选择、行操作。 */
import { Button, Select, Space, Tag } from '@douyinfe/semi-ui';
import { IconRefresh } from '../../components/icons';
import { X } from '../../components/icons';
import { Button as FluidButton } from '../../components/fluid/Button';
import { DisplayBadge } from '../../components/fluid/DisplayBadge';
import { FluidDataTable } from '../../components/fluid/FluidDataTable';
import { SearchField } from '../../components/fluid/forms/SearchField';
import { typeClass } from '../../components/fluid/vendor/type-scale';
import { ErrorBanner } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { formatDateTime } from '../../lib/format';
import {
    STATUS_VALUES, executionDurationMs, formatDurationMs, isRunning, statusLabel, statusTagColor, toolDisplayName
} from './utils';

export function ExecutionStatusTag({ status }) {
    const t = useT();
    return (
        <Tag size="small" color={statusTagColor(status)} shape="square">
            {statusLabel(t, status)}
        </Tag>
    );
}

export default function ExecutionTable({
    data, loading, error, page, pageSize, status, toolInput,
    selected, onQuery, onPageChange, onRefresh, onOpenDetail, onCancel, onDelete,
    onSelectionChange, canWrite, canDelete
}) {
    const t = useT();
    const executions = data?.executions || [];
    const total = Number(data?.total) || 0;

    const statusOptions = [
        { value: 'all', label: t('mcp.filterAll', null, '全部') },
        ...STATUS_VALUES.map(value => ({ value, label: statusLabel(t, value) }))
    ];

    const columns = [
        {
            title: t('mcpMonitor.columnTool', null, '工具'),
            dataIndex: 'toolName',
            render: value => (
                <span className="mcp-monitor-cell-tool">{toolDisplayName(value) || t('mcpMonitor.unknownTool', null, '未知工具')}</span>
            )
        },
        {
            title: t('mcpMonitor.columnStatus', null, '状态'),
            dataIndex: 'status',
            width: 110,
            render: value => {
                const text = statusLabel(t, value);
                const tone = statusTagColor(value);
                return (
                    <DisplayBadge tone={tone} className={`mcp-monitor-list-badge ${typeClass('caption')}`}
                        aria-label={typeof text === 'string' ? `Tag: ${text}` : ''}
                        style={{ color: `rgb(var(--semi-${tone}-8))`, backgroundColor: `rgba(var(--semi-${tone}-5), 0.15)` }}>
                        {text}
                    </DisplayBadge>
                );
            }
        },
        {
            title: t('mcpMonitor.columnStartTime', null, '开始时间'),
            dataIndex: 'startTime',
            width: 180,
            render: value => formatDateTime(value)
        },
        {
            title: t('mcpMonitor.columnDuration', null, '耗时'),
            dataIndex: 'duration',
            width: 110,
            render: (value, record) => formatDurationMs(executionDurationMs(record))
        },
        {
            title: t('common.actions', null, '操作'),
            dataIndex: 'id',
            width: 230,
            render: (id, record) => (
                <Space spacing={4} wrap>
                    <Button size="small" theme="borderless" onClick={() => onOpenDetail(id)}>
                        {t('mcpMonitor.viewDetail', null, '详情')}
                    </Button>
                    {isRunning(record.status) && (
                        <Button
                            size="small"
                            theme="borderless"
                            disabled={!canWrite}
                            onClick={() => onCancel(record)}
                        >
                            {t('mcpMonitor.terminateExecution', null, '终止')}
                        </Button>
                    )}
                    <Button
                        size="small"
                        theme="borderless"
                        type="danger"
                        disabled={!canDelete}
                        onClick={() => onDelete(record)}
                    >
                        {t('common.delete', null, '删除')}
                    </Button>
                </Space>
            )
        }
    ];

    const pagination = {
        currentPage: page,
        pageSize,
        total,
        showSizeChanger: true,
        pageSizeOpts: [20, 50, 100],
        showTotal: true,
        showRange: true,
        hideOnEmpty: true,
        preserveFirstRecord: true,
        onPageChange: next => onPageChange(next, pageSize),
        onPageSizeChange: size => onPageChange(1, size)
    };

    return (
        <>
            <ErrorBanner error={error} onRetry={onRefresh} />
            <FluidDataTable
                className="mcp-monitor-execution-table"
                role="grid"
                columns={columns}
                dataSource={executions}
                rowKey="id"
                loading={loading}
                pagination={pagination}
                scroll={{ x: 723 }}
                toolbarAction={(
                    <Button icon={<IconRefresh />} theme="borderless" onClick={onRefresh} loading={loading}>
                        {t('common.refresh', null, '刷新')}
                    </Button>
                )}
                emptyText={t('mcpMonitor.noExecutions', null, '暂无执行记录')}
                rowSelection={{
                    selectedRowKeys: selected,
                    getLabel: record => toolDisplayName(record.toolName) || record.id,
                    onChange: keys => onSelectionChange(keys || [])
                }}
                toolbar={(
                    <Space spacing={8} wrap>
                        <div className="mcp-monitor-filter-input">
                            <SearchField width="100%" value={toolInput}
                                placeholder={t('mcp.toolSearchPlaceholder', null, '输入工具名称…')}
                                onChange={event => onQuery({ toolInput: event.currentTarget.value })} />
                            {toolInput && (
                                <FluidButton variant="ghost" size="icon-compact" tabIndex={-1}
                                    className="mcp-monitor-filter-clear"
                                    aria-label={t('common.clearSearch', null, '清除搜索')}
                                    onClick={() => onQuery({ toolInput: '' })}>
                                    <X size={16} aria-hidden="true" />
                                </FluidButton>
                            )}
                        </div>
                        <Select
                            value={status}
                            style={{ width: 150 }}
                            optionList={statusOptions}
                            onChange={value => onQuery({ status: value })}
                        />
                    </Space>
                )}
            />
        </>
    );
}
