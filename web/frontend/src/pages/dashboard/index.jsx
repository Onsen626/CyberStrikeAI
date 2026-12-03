import { useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Banner, Button, Space, Tag, Typography } from '@douyinfe/semi-ui';
import {
    IconArrowRight, IconBolt, IconCheckCircleStroked, IconCheckList,
    IconComment, IconShield, IconTerminal
} from '@douyinfe/semi-icons';
import { Button as FluidButton } from '../../components/fluid/Button';
import { LoadingOverlay, LoadingStatus } from '../../components/fluid/InlineLoading';
import { ProgressTrack } from '../../components/fluid/ProgressTrack';
import { typeClass } from '../../components/fluid/vendor/type-scale';
import { api } from '../../lib/http';
import { useT } from '../../lib/i18n';
import { useInterval, useResource } from '../../components/hooks';
import { PageHeader, SectionCard, StatGrid, ErrorBanner, SeverityTag } from '../../components/ui';
import { formatDateTime, formatNumber, formatPercent } from '../../lib/format';
import VulnerabilityOverview, { asCount, displayCount, severityCount } from './vulnerability-overview';
import './page.css';

const { Text } = Typography;
const compactNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

async function safe(path, query) {
    try {
        return await api.get(path, query);
    } catch {
        return null;
    }
}

async function loadDashboard() {
    const [
        agentTasks, vulnStats, pendingVulnStats, vulnList, batchQueues, monitorStats, tokenUsage,
        knowledgeStats, skillsStats, roles, agents, hitlPending, externalMcp,
        webshell, c2Listeners, c2Sessions, projectSummary, toolsConfig
    ] = await Promise.all([
        safe('/agent-loop/tasks'),
        safe('/vulnerabilities/stats'),
        safe('/vulnerabilities/stats', { status: 'open' }),
        safe('/vulnerabilities', { limit: 8, page: 1 }),
        safe('/batch-tasks', { limit: 200, page: 1 }),
        safe('/monitor/stats', { top: 8 }),
        safe('/usage/tokens', { days: 7, limit: 20 }),
        safe('/knowledge/stats'),
        safe('/skills/stats'),
        safe('/roles'),
        safe('/multi-agent/markdown-agents'),
        safe('/hitl/pending'),
        safe('/external-mcp/stats'),
        safe('/webshell/connections'),
        safe('/c2/listeners'),
        safe('/c2/sessions', { limit: 200 }),
        safe('/projects/dashboard-summary', { fact_limit: 8 }),
        safe('/config/tools', { page: 1, page_size: 1, include_external: false })
    ]);
    const sources = {
        agentTasks, vulnStats, pendingVulnStats, vulnList, batchQueues, monitorStats, tokenUsage,
        knowledgeStats, skillsStats, roles, agents, hitlPending, externalMcp,
        webshell, c2Listeners, c2Sessions, projectSummary, toolsConfig
    };
    return {
        ...sources,
        unavailableCount: Object.values(sources).filter(value => value == null).length,
        sourceCount: Object.keys(sources).length,
        loadedAt: new Date().toISOString()
    };
}

function getList(value, ...keys) {
    if (Array.isArray(value)) return value;
    for (const key of keys) {
        if (Array.isArray(value?.[key])) return value[key];
    }
    return null;
}

function countList(value, ...keys) {
    return getList(value, ...keys)?.length ?? null;
}

function RecentVulnerabilities({ data, loading, onOpen }) {
    const list = getList(data, 'vulnerabilities');
    return (
        <DashboardSummaryFeed
            items={list || []}
            loading={loading}
            unavailable={list === null}
            emptyTitle="暂无漏洞记录"
            emptyDescription="测评发现的漏洞会汇集到这里，便于跟进与复核。"
            listClassName="dashboard-record-feed"
            renderItem={item => (
                <li key={item.id}>
                    <div className="dashboard-record">
                        <FluidButton variant="ghost" className="dashboard-record-link" onClick={() => onOpen(item.id)}>
                            {item.title || item.name || '未命名漏洞'}
                        </FluidButton>
                        <span className={`dashboard-meta ${typeClass('caption')}`}>
                            {item.host || item.target || '—'} · {formatDateTime(item.created_at)}
                        </span>
                    </div>
                    <div className="dashboard-record-extra"><SeverityTag severity={item.severity} /></div>
                </li>
            )}
        />
    );
}

function RecentFacts({ summary, loading, onOpen }) {
    const facts = getList(summary, 'recent_facts', 'facts');
    return (
        <DashboardSummaryFeed
            items={facts || []}
            loading={loading}
            unavailable={facts === null}
            emptyTitle="暂无近期事实"
            emptyDescription="项目沉淀的事实与证据将在这里展示。"
            listClassName="dashboard-record-feed dashboard-facts"
            renderItem={(fact, index) => (
                <li key={fact.id || fact.key || fact.fact_key || index}>
                    <div className="dashboard-record">
                        <span className={`dashboard-fact-title ${typeClass('subtitle')}`}>
                            <strong>{fact.title || fact.summary || fact.key || fact.fact_key || fact.subject || '事实'}</strong>
                        </span>
                        <span className={`dashboard-meta ${typeClass('caption')}`}>
                            {fact.project_name || fact.projectName || fact.value || '—'}
                        </span>
                    </div>
                    <div className="dashboard-record-extra">
                        <Space spacing={8}>
                            {fact.status && <Tag size="small">{fact.status}</Tag>}
                            {fact.project_id && (
                                <FluidButton
                                    variant="ghost"
                                    size="icon"
                                    className="dashboard-fact-project"
                                    aria-label="查看所属项目"
                                    onClick={() => onOpen(fact.project_id)}
                                >
                                    <IconArrowRight aria-hidden="true" />
                                </FluidButton>
                            )}
                        </Space>
                    </div>
                </li>
            )}
        />
    );
}

export default function DashboardPage() {
    const t = useT();
    const navigate = useNavigate();
    const { data, loading, error, reload } = useResource(loadDashboard, []);
    useInterval(() => reload({ silent: true }), 60000);

    const metrics = useMemo(() => {
        const runningAgents = countList(data?.agentTasks, 'tasks');
        const tokenCount = asCount(data?.tokenUsage?.summary?.totalTokens);
        const critical = severityCount(data?.vulnStats, 'critical');
        const pendingHigh = severityCount(data?.pendingVulnStats, 'high');
        const summary = data?.monitorStats?.summary;
        const successCalls = asCount(summary?.successCalls);
        const failedCalls = asCount(summary?.failedCalls);
        const effective = successCalls === null || failedCalls === null ? null : successCalls + failedCalls;
        const rate = effective > 0 ? successCalls / effective : null;
        const queues = getList(data?.batchQueues, 'queues');
        const batchRunning = queues?.filter(queue => String(queue.status).toLowerCase() === 'running').length;
        return [
            {
                id: 'tasks',
                label: t('dashboard.runningConversations', null, '运行中任务'),
                value: displayCount(runningAgents),
                detail: `运行中批量队列 ${displayCount(batchRunning)}`,
                icon: <IconCheckList />,
                onClick: () => navigate('/tasks')
            },
            {
                id: 'vulnerabilities',
                label: t('dashboard.vulnTotal', null, '漏洞总数'),
                value: displayCount(data?.vulnStats?.total),
                detail: t('dashboard.openHighCountLabel', { count: displayCount(pendingHigh) }, `待处理高危 ${displayCount(pendingHigh)}`),
                tone: critical > 0 ? 'danger' : undefined,
                icon: <IconShield />,
                onClick: () => navigate('/vulnerabilities')
            },
            {
                id: 'calls',
                label: t('dashboard.toolCalls', null, '工具调用'),
                value: displayCount(summary?.totalCalls),
                detail: `涉及工具 ${displayCount(summary?.toolCount)}`,
                icon: <IconTerminal />,
                onClick: () => navigate('/mcp-monitor')
            },
            {
                id: 'rate',
                label: t('dashboard.successRate', null, '执行成功率'),
                value: rate === null ? '—' : formatPercent(rate),
                detail: effective === null ? '执行结果暂不可用' : effective === 0 ? '尚无已完成调用' : `失败 ${displayCount(failedCalls)} 次`,
                tone: rate !== null && rate < 0.8 ? 'warning' : undefined,
                icon: <IconCheckCircleStroked />,
                onClick: () => navigate('/mcp-monitor')
            },
            {
                id: 'tokens',
                label: t('dashboard.tokenUsage', null, 'Token 用量（7 天）'),
                value: tokenCount >= 1_000_000 ? compactNumber.format(tokenCount) : displayCount(tokenCount),
                valueTitle: tokenCount >= 1_000_000 ? displayCount(tokenCount) : undefined,
                detail: `调用次数 ${displayCount(data?.tokenUsage?.summary?.modelCalls ?? data?.tokenUsage?.summary?.calls)}`,
                icon: <IconBolt />,
                onClick: () => navigate('/settings?section=token-usage')
            }
        ].map(metric => ({ ...metric, loading, detail: loading ? '正在刷新数据' : metric.detail }));
    }, [data, loading, navigate, t]);

    const alerts = useMemo(() => {
        const list = [];
        const critical = severityCount(data?.vulnStats, 'critical');
        if (critical > 0) list.push({ id: 'critical', text: `${displayCount(critical)} 条严重漏洞`, page: '/vulnerabilities' });
        const pending = countList(data?.hitlPending, 'items', 'pending');
        if (pending > 0) list.push({ id: 'pending', text: `${displayCount(pending)} 项审批待处理`, page: '/hitl' });
        const failed = asCount(data?.monitorStats?.summary?.failedCalls);
        if (failed > 0) list.push({ id: 'failed', text: `工具调用失败 ${displayCount(failed)} 次`, page: '/mcp-monitor' });
        const mcpTotal = asCount(data?.externalMcp?.total);
        const mcpConnected = asCount(data?.externalMcp?.connected);
        if (mcpTotal !== null && mcpConnected !== null && mcpTotal > mcpConnected) {
            list.push({ id: 'mcp', text: `${displayCount(mcpTotal - mcpConnected)} 个外部 MCP 未连接`, page: '/mcp-management' });
        }
        return list;
    }, [data]);

    const capability = useMemo(() => [
        { id: 'tools', label: 'MCP 工具', value: data?.toolsConfig?.total, page: '/mcp-management' },
        { id: 'knowledge', label: '知识条目', value: data?.knowledgeStats?.total_items, page: '/knowledge-management' },
        { id: 'skills', label: '技能', value: data?.skillsStats?.total_skills, page: '/skills-management' },
        { id: 'roles', label: '角色', value: countList(data?.roles, 'roles'), page: '/roles-management' },
        { id: 'agents', label: '智能体', value: countList(data?.agents, 'agents'), page: '/agents-management' },
        { id: 'webshell', label: 'WebShell 连接', value: countList(data?.webshell, 'connections'), page: '/webshell' },
        { id: 'listeners', label: 'C2 监听器', value: countList(data?.c2Listeners, 'listeners'), page: '/c2-listeners' },
        { id: 'sessions', label: 'C2 会话', value: countList(data?.c2Sessions, 'sessions', 'items'), page: '/c2-sessions' }
    ], [data]);

    const lastUpdated = data?.loadedAt ? formatDateTime(data.loadedAt) : '—';
    const openProject = id => navigate(`/projects?id=${encodeURIComponent(id)}`);

    return (<>
        <LoadingStatus loading={loading} />
        <div className="dashboard-page" aria-busy={loading}>
            <PageHeader
                title={t('dashboard.title', null, '仪表盘')}
                description={`最近刷新 ${lastUpdated} · 每 60 秒自动刷新`}
                extra={<>
                    <FluidButton variant="secondary" leadingIcon={RefreshCw} onClick={() => reload()} loading={loading}>{t('common.refresh', null, '刷新')}</FluidButton>
                    <Button theme="solid" icon={<IconComment />} onClick={() => navigate('/chat')}>进入对话</Button>
                </>}
            />
            <StatGrid metrics={metrics} columns={5} />

            <ErrorBanner error={error} onRetry={() => reload()} />
            {data?.unavailableCount > 0 && (
                <Banner
                    className="dashboard-notice"
                    type="info"
                    fullMode={false}
                    closeIcon={null}
                    title={data.unavailableCount === data.sourceCount ? '数据暂不可用' : '部分数据不可用'}
                    description={data.unavailableCount === data.sourceCount
                        ? '本次未能取得仪表盘数据，请检查服务连接后刷新重试。'
                        : `${data.unavailableCount} 项数据源未能加载，相关数值以 — 显示。已返回的数据仍可查看，请稍后刷新重试。`}
                />
            )}
            {alerts.length > 0 && (
                <Banner
                    className="dashboard-notice"
                    type="warning"
                    fullMode={false}
                    closeIcon={null}
                    description={(
                        <Space wrap spacing={8}>
                            <Text strong>需要关注</Text>
                            {alerts.map(item => (
                                <Button key={item.id} theme="borderless" type="warning" icon={<IconArrowRight />} iconPosition="right" onClick={() => navigate(item.page)}>
                                    {item.text}
                                </Button>
                            ))}
                        </Space>
                    )}
                />
            )}

            <div className="dashboard-grid">
                <div className="dashboard-column">
                    <VulnerabilityOverview
                        stats={data?.vulnStats}
                        pendingStats={data?.pendingVulnStats}
                        latest={data?.vulnList?.vulnerabilities?.[0]?.created_at}
                        loadedAt={data?.loadedAt}
                        loading={loading}
                    />
                    <SectionCard
                        title={t('dashboard.recentVulns', null, '最近漏洞')}
                        extra={<Button theme="borderless" size="small" icon={<IconArrowRight />} iconPosition="right" onClick={() => navigate('/vulnerabilities')}>查看全部</Button>}
                    >
                        <RecentVulnerabilities data={data?.vulnList} loading={loading} onOpen={id => navigate(`/vulnerabilities?id=${encodeURIComponent(id)}`)} />
                    </SectionCard>
                </div>
                <div className="dashboard-column">
                    <SectionCard
                        title={t('dashboard.projects', null, '项目概览')}
                        extra={<Button theme="borderless" size="small" icon={<IconArrowRight />} iconPosition="right" onClick={() => navigate('/projects')}>全部项目</Button>}
                    >
                        <ProjectSummary summary={data?.projectSummary} loading={loading} onOpen={openProject} />
                    </SectionCard>
                    <SectionCard
                        title={t('dashboard.toolsTop', null, '工具调用 Top')}
                        extra={<Button theme="borderless" size="small" onClick={() => navigate('/mcp-monitor')}>调用监控</Button>}
                    >
                        <TopTools data={data?.monitorStats} loading={loading} />
                    </SectionCard>
                    <SectionCard
                        className="dashboard-capability-card"
                        bodyClassName="dashboard-capability-body"
                        title={t('dashboard.capability', null, '能力与运行态')}
                    >
                        <ul role="list" className="dashboard-summary-list dashboard-capabilities">
                            {capability.map(item => (
                                <li key={item.id}>
                                    <FluidButton variant="ghost" className="dashboard-capability" onClick={() => navigate(item.page)}>
                                        <span className="dashboard-capability-content">
                                            <span>{item.label}</span>
                                            <span className="dashboard-capability-value">{loading ? '…' : displayCount(item.value)}</span>
                                        </span>
                                    </FluidButton>
                                </li>
                            ))}
                        </ul>
                    </SectionCard>
                </div>
            </div>
            <SectionCard className="dashboard-facts-card" title={t('dashboard.recentFacts', null, '近期事实')}>
                <RecentFacts summary={data?.projectSummary} loading={loading} onOpen={openProject} />
            </SectionCard>
        </div>
    </>);
}

function DashboardSummaryFeed({ items, loading, unavailable, emptyTitle, emptyDescription, listClassName = '', renderItem }) {
    return (
        <div className="cs-fluid-scope dashboard-summary-feed">
            <LoadingOverlay loading={loading}>
                {items.length > 0 ? (
                    <ul role="list" className={`dashboard-summary-list ${listClassName}`}>
                        {items.map(renderItem)}
                    </ul>
                ) : (
                    <div className="dashboard-summary-empty">
                        <div>
                            <h6 className={typeClass('subtitle')}>
                                {loading ? '正在加载数据' : unavailable ? '数据暂不可用' : emptyTitle}
                            </h6>
                            <p className={typeClass('caption')}>
                                {loading ? '正在读取最新记录，请稍候。' : unavailable ? '未能取得数据，请稍后刷新重试。' : emptyDescription}
                            </p>
                        </div>
                    </div>
                )}
            </LoadingOverlay>
        </div>
    );
}

function TopTools({ data, loading }) {
    const tools = getList(data, 'topTools');
    const items = tools?.slice(0, 8).map(tool => ({
        name: tool.name || tool.toolName || '未命名工具',
        count: asCount(tool.count ?? tool.calls ?? tool.totalCalls)
    })) || [];
    const max = Math.max(...items.map(tool => tool.count ?? 0), 1);
    return (
        <DashboardSummaryFeed
            items={items}
            loading={loading}
            unavailable={tools === null}
            emptyTitle="暂无工具调用"
            emptyDescription="执行任务后，可在这里查看使用最多的工具。"
            renderItem={(tool, index) => (
                <li key={`${tool.name}-${index}`} className="dashboard-tool-row">
                    <span className={`dashboard-tool-rank ${typeClass('caption')}`}>{index + 1}</span>
                    <div className="dashboard-record">
                        <div className="dashboard-tool-heading">
                            <span className={`dashboard-tool-name ${typeClass('subtitle')}`} title={tool.name}>{tool.name}</span>
                            <span className={`dashboard-count ${typeClass('caption')}`}>{displayCount(tool.count)} 次</span>
                        </div>
                        {tool.count !== null && (
                            <ProgressTrack value={Math.round((tool.count / max) * 100)} fill="var(--semi-color-primary)"
                                label={`${tool.name}调用次数`} valueText={`${displayCount(tool.count)} 次`} />
                        )}
                    </div>
                </li>
            )}
        />
    );
}

function ProjectSummary({ summary, loading, onOpen }) {
    const projects = getList(summary, 'projects');
    const recent = projects?.slice(0, 6) || [];
    const facts = getList(summary, 'recent_facts', 'facts');
    const totalsSource = summary?.totals || summary;
    const totals = [
        ['活跃项目', totalsSource?.active_projects ?? totalsSource?.activeProjects],
        ['事实总数', totalsSource?.total_facts ?? totalsSource?.totalFacts],
        ['最近事实', facts?.length]
    ];
    return (
        <div>
            <dl className="dashboard-project-totals">
                {totals.map(([label, value]) => (
                    <div key={label}>
                        <dt>{label}</dt>
                        <dd>{loading ? '…' : displayCount(value)}</dd>
                    </div>
                ))}
            </dl>
            <DashboardSummaryFeed
                items={recent}
                loading={loading}
                unavailable={!summary}
                emptyTitle={projects === null ? '在项目中继续工作' : '暂无项目'}
                emptyDescription={projects === null ? '当前摘要提供项目与事实统计，完整列表请查看全部项目。' : '创建项目后，在这里跟进项目进展。'}
                listClassName="dashboard-recent-projects"
                renderItem={project => (
                    <li key={project.id} className="dashboard-record">
                        <FluidButton variant="ghost" className="dashboard-record-link" onClick={() => onOpen(project.id)}>
                            {project.name || '未命名项目'}
                        </FluidButton>
                        <span className={`dashboard-meta ${typeClass('caption')}`}>
                            {project.status || '—'} · {formatDateTime(project.updated_at)}
                        </span>
                    </li>
                )}
            />
        </div>
    );
}
