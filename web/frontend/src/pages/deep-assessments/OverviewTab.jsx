/** 概览：主要结果、运行摘要和验收要求。 */
import { useEffect, useState } from 'react';
import { api } from '../../lib/http';
import { Button, Space, Typography } from '@douyinfe/semi-ui';
import { useT } from '../../lib/i18n';
import { useInterval } from '../../components/hooks';
import { SectionCard, StatGrid, KeyValueList } from '../../components/ui';
import { formatDateTime, formatNumber } from '../../lib/format';
import { formatElapsed, isActive, statusText } from './labels';

const { Text, Paragraph } = Typography;

function ActiveElapsed({ startedAt, seconds }) {
    const [now, setNow] = useState(Date.now);
    useInterval(() => setNow(Date.now()), 1000);
    const currentRunSeconds = Math.max(0, Math.floor((now - startedAt) / 1000));
    return formatElapsed(seconds + currentRunSeconds);
}

function CollectionNote({ id }) {
    const [info, setInfo] = useState(null);
    useEffect(() => {
        let cancelled = false;
        api.get(`/assets/collections/${id}`)
            .then(data => { if (!cancelled) setInfo(data?.collection || null); })
            .catch(() => { if (!cancelled) setInfo(null); });
        return () => { cancelled = true; };
    }, [id]);
    if (!info) return null;
    return (
        <Text type="tertiary">
            本次范围 {info.name}：可见资产 {info.member_count || 0} 个，已确认观察 {info.observed || 0} 个。项目历史观察和逐项验收分开统计，缺证据的必验项保持未完成。
        </Text>
    );
}

export default function OverviewTab({ task, canWrite, onGuidance, onAnswer }) {
    const t = useT();
    const reviewCount = task.review_count
        || (task.steps || []).filter(step => ['uncertain', 'cleanup_unconfirmed'].includes(step.status)).length;
    const activeSeconds = task.active_seconds ?? 0;
    const startedAt = isActive(task) ? Date.parse(task.run_started_at) : NaN;
    let statusDetail = formatElapsed(activeSeconds);
    if (task.archived) {
        statusDetail = '已归档';
    } else if (Number.isFinite(startedAt)) {
        statusDetail = <ActiveElapsed key={startedAt} startedAt={startedAt} seconds={activeSeconds} />;
    }
    const metrics = [
        {
            id: 'status',
            label: t('deepAssessments.status', null, '状态'),
            value: <span className="assessment-status-value">{statusText(t, task.status)}</span>,
            detail: statusDetail
        },
        {
            id: 'rounds',
            label: t('deepAssessments.rounds', null, '规划轮次'),
            value: formatNumber(task.rounds || 0)
        },
        {
            id: 'tokens',
            label: t('deepAssessments.tokens', null, '累计 Token'),
            value: formatNumber(task.tokens_used || 0)
        },
        {
            id: 'review',
            label: '待核对',
            value: formatNumber(reviewCount),
            detail: reviewCount ? '需要人工确认工具结果' : '无待核对记录'
        }
    ];

    const briefItems = [
        {
            label: t('deepAssessments.objective', null, '目标'),
            value: <Paragraph className="assessment-pre">{task.objective || '—'}</Paragraph>
        },
        {
            label: t('deepAssessments.scope', null, '补充限制与排除项'),
            value: <Paragraph className="assessment-pre">{task.scope || '—'}</Paragraph>
        },
        {
            label: t('deepAssessments.criteria', null, '验收条件'),
            value: <Paragraph className="assessment-pre">{task.criteria || '—'}</Paragraph>
        },
    ];
    if (task.question) {
        briefItems.push({
            label: t('deepAssessments.question', null, '待补充信息'),
            value: <Paragraph className="assessment-pre">{task.question}</Paragraph>
        });
    }

    return (
        <div className="assessment-tab">
            <SectionCard title="主要结果">
                <Paragraph className="assessment-pre">{task.summary || '暂无任务结论'}</Paragraph>
            </SectionCard>
            <StatGrid metrics={metrics} columns={4} />
            {task.collection_id ? <CollectionNote id={task.collection_id} /> : null}

            <SectionCard
                title="目标与测评要求"
                extra={(
                    <Space>
                        {canWrite && !task.archived && task.status !== 'completed' && task.status !== 'cancelled' ? (
                            <Button size="small" onClick={onGuidance}>补充方向</Button>
                        ) : null}
                        {canWrite && task.question ? <Button size="small" theme="solid" type="primary" onClick={onAnswer}>答复</Button> : null}
                    </Space>
                )}
            >
                <KeyValueList items={briefItems} columns={1} />
                <div className="assessment-facts-row">
                    <Text type="tertiary">自动续跑：{task.auto_resume ? '已开启' : '已关闭'}</Text>
                    <Text type="tertiary">并行步骤：{task.concurrency || '—'}</Text>
                    <Text type="tertiary">人工审批：{task.hitl_policy || '系统默认'}</Text>
                    <Text type="tertiary">最近更新：{formatDateTime(task.updated_at)}</Text>
                </div>
                {Array.isArray(task.guidance) && task.guidance.length ? (
                    <div className="assessment-guidance">
                        <Text strong>人工补充</Text>
                        {task.guidance.map((note, index) => (
                            <div key={`${index}-${note.slice(0, 8)}`} className="assessment-guidance-item">
                                <Text type="tertiary">#{index + 1}</Text>
                                <Paragraph className="assessment-pre">{note}</Paragraph>
                            </div>
                        ))}
                    </div>
                ) : null}
                <Paragraph type="tertiary" className="assessment-hint">
                    打开页面不会自动启动任务；自动续跑只针对服务重启前的执行，草稿、手动暂停和待核对任务不会自动开始。
                </Paragraph>
            </SectionCard>

        </div>
    );
}
