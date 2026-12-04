/** 深度任务列表：筛选、进度、新建、删除与进入工作台。 */
import { useEffect, useMemo, useState } from 'react';
import { Button, Input, RadioGroup, Select, Space, Typography } from '@douyinfe/semi-ui';
import { Circle, CircleCheck, CircleX, CircleDot } from '../../components/icons';
import { IconDelete, IconPlus, IconSearch } from '../../components/icons';
import { api } from '../../lib/http';
import { useT } from '../../lib/i18n';
import { useAuth } from '../../lib/auth';
import { useDebounced, useResource } from '../../components/hooks';
import { RefreshButton } from '../../components/fluid/RefreshButton';
import { ProgressTrack } from '../../components/fluid/ProgressTrack';
import {
    PageHeader, SectionCard, DataTable, ErrorBanner, StatusTag, confirmAction, toastError, toastSuccess
} from '../../components/ui';
import { formatDateTime, formatNumber } from '../../lib/format';
import { PERM_DELETE, PERM_WRITE, canDeleteTask, countsProgress, needsReview, statusText } from './labels';
import CreateAssessmentDrawer from './CreateDrawer';

const { Text } = Typography;

const STATUS_OPTIONS = [
    'draft', 'running', 'paused', 'blocked', 'failed', 'waiting_input', 'waiting_retry',
    'recovering', 'uncertain', 'cleanup_unconfirmed', 'completed', 'cancelled'
];

export default function AssessmentList({ onOpen }) {
    const t = useT();
    const { hasPermission } = useAuth();
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('');
    const [archived, setArchived] = useState(false);
    const [page, setPage] = useState(0);
    const [createOpen, setCreateOpen] = useState(false);
    const [summaries, setSummaries] = useState({});
    const debouncedQuery = useDebounced(query, 300);

    const canWrite = hasPermission(PERM_WRITE);
    const canDelete = hasPermission(PERM_DELETE);

    const listQuery = useMemo(() => ({
        q: debouncedQuery,
        status,
        limit: 20,
        offset: page * 20,
        archived: archived ? 'true' : ''
    }), [debouncedQuery, status, page, archived]);

    const resource = useResource(() => api.get('/deep-assessments', listQuery), [listQuery]);
    const tasks = useMemo(() => resource.data?.tasks || [], [resource.data]);

    useEffect(() => { setPage(0); }, [debouncedQuery, status, archived]);

    // 列表投影不含目标与步骤，按行补一次 step_limit=1 的轻量详情，用于真实进度与目标展示。
    useEffect(() => {
        const pending = tasks.filter(task => !summaries[`${task.id}:${task.updated_at}`]);
        if (!pending.length) return undefined;
        let cancelled = false;
        let cursor = 0;
        const collected = {};
        const worker = async () => {
            while (!cancelled && cursor < pending.length) {
                const task = pending[cursor];
                cursor += 1;
                try {
                    const data = await api.get(`/deep-assessments/${task.id}`, { step_limit: 1 });
                    collected[`${task.id}:${task.updated_at}`] = {
                        objective: data?.task?.objective || '',
                        counts: data?.intent_counts || {},
                        total: data?.step_total ?? (data?.task?.steps || []).length
                    };
                } catch (error) {
                    collected[`${task.id}:${task.updated_at}`] = { objective: '', counts: {}, total: 0, failed: true };
                }
            }
        };
        Promise.all([worker(), worker(), worker(), worker()]).then(() => {
            if (!cancelled && Object.keys(collected).length) {
                setSummaries(prev => ({ ...prev, ...collected }));
            }
        });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tasks]);

    const removeTask = task => {
        confirmAction({
            title: t('deepAssessments.delete', null, '删除'),
            content: `删除任务「${task.name || task.id}」？关联执行会话仍保留。`,
            okText: t('deepAssessments.delete', null, '删除'),
            onOk: async () => {
                try {
                    await api.del(`/deep-assessments/${task.id}`);
                    toastSuccess(t('deepAssessments.deleted', null, '已删除'));
                    await resource.reload();
                } catch (error) {
                    toastError(error, t('deepAssessments.deleteFailed', null, '删除失败'));
                }
            }
        });
    };

    const columns = [{
        title: t('deepAssessments.listTitle', null, '任务列表'),
        dataIndex: 'name',
        render: (value, record) => {
            const summary = summaries[`${record.id}:${record.updated_at}`];
            const progress = summary && !summary.failed && countsProgress(summary.counts, summary.total);
            const count = progress && `${progress.done} / ${progress.total} 意图`;
            const StatusIcon = { completed: CircleCheck, failed: CircleX, running: CircleDot }[record.status] || Circle;
            const objective = summary?.objective || record.summary;
            return (
                <div className="task-history-record">
                    <StatusIcon aria-hidden="true" className="task-history-icon" data-status={record.status} size={19} />
                    <div className="task-history-description">
                        <button className="task-history-name" onClick={() => onOpen?.(record.id)}>{value || record.id}</button>
                        <div className="task-history-summary">
                            <StatusTag status={record.status} label={statusText(t, record.status)} />
                            {record.archived && <StatusTag status="archived" label={statusText(t, 'archived')} />}
                            {needsReview(record) && <StatusTag status="needs_review" label={statusText(t, 'needs_review')} />}
                            {objective && <span title={objective}>{objective}</span>}
                        </div>
                    </div>
                    <div className="task-history-meta">
                        <code title={record.id}>{record.id}</code>
                        <time dateTime={record.created_at}>{formatDateTime(record.created_at)}</time>
                    </div>
                    <div className="assessment-progress">
                        {progress && <ProgressTrack value={progress.percent} valueText={count} showPercent
                            label={`${t('deepAssessments.plan', null, '意图队列')} · ${value || record.id}`} />}
                        <small><span>{progress ? count : '—'}</span> · {t('deepAssessments.rounds', null, '规划轮次')} {formatNumber(record.rounds || 0)}</small>
                    </div>
                    <Button theme="borderless" size="small" type="danger" icon={<IconDelete />}
                        aria-label={t('deepAssessments.delete', null, '删除')} title={t('deepAssessments.delete', null, '删除')}
                        disabled={!canDelete || !canDeleteTask(record)} onClick={() => removeTask(record)} />
                </div>
            );
        }
    }];

    return (
        <div className="assessment-page">
            <PageHeader
                title={t('deepAssessments.historyTitle', null, '任务')}
                description={t('deepAssessments.subtitle', null, '查看任务记录、状态和进度。')}
                extra={[
                    <RefreshButton key="refresh" onClick={() => resource.reload()} busy={resource.loading}>
                        {t('deepAssessments.refresh', null, '刷新')}
                    </RefreshButton>,
                    <Button key="create" icon={<IconPlus />} theme="solid" type="primary" disabled={!canWrite} onClick={() => setCreateOpen(true)}>
                        {t('deepAssessments.create', null, '新建任务')}
                    </Button>
                ]}
            />
            <ErrorBanner error={resource.error} onRetry={() => resource.reload()} />
            <SectionCard
                className="assessment-list-card"
                title={t('deepAssessments.listTitle', null, '任务列表')}
                extra={(
                    <RadioGroup
                        className="assessment-view-options"
                        aria-label={t('deepAssessments.archiveFilter', null, '归档状态')}
                        type="button"
                        value={archived ? 'archived' : 'unarchived'}
                        options={[
                            { value: 'unarchived', label: t('deepAssessments.unarchivedTasks', null, '未归档') },
                            { value: 'archived', label: t('deepAssessments.archivedTasks', null, '已归档') }
                        ]}
                        onChange={event => setArchived(event.target.value === 'archived')}
                    />
                )}
            >
                <div className="assessment-toolbar">
                    <Input
                        prefix={<IconSearch />}
                        value={query}
                        onChange={setQuery}
                        placeholder={t('deepAssessments.search', null, '搜索任务名称')}
                        style={{ width: 260 }}
                        showClear
                    />
                    <Select
                        value={status}
                        onChange={value => setStatus(value || '')}
                        optionList={[{ value: '', label: t('deepAssessments.all', null, '全部状态') }, ...STATUS_OPTIONS.map(value => ({ value, label: statusText(t, value) }))]}
                        style={{ width: 160 }}
                    />
                </div>
                <DataTable
                    showHeader={false}
                    columns={columns}
                    dataSource={tasks}
                    rowKey="id"
                    loading={resource.loading}
                    pagination={false}
                    emptyText={t('deepAssessments.empty', null, '暂无任务记录')}
                />
                <div className="assessment-pager">
                    <Space>
                        <Button size="small" disabled={page === 0} onClick={() => setPage(value => Math.max(0, value - 1))}>
                            {t('deepAssessments.previous', null, '上一页')}
                        </Button>
                        <Text type="tertiary">第 {page + 1} 页</Text>
                        <Button size="small" disabled={!resource.data?.has_more} onClick={() => setPage(value => value + 1)}>
                            {t('deepAssessments.next', null, '下一页')}
                        </Button>
                    </Space>
                </div>
            </SectionCard>
            <CreateAssessmentDrawer
                visible={createOpen}
                onCancel={() => setCreateOpen(false)}
                onCreated={task => {
                    setCreateOpen(false);
                    resource.reload();
                    if (task?.id) onOpen?.(task.id);
                }}
            />
        </div>
    );
}
