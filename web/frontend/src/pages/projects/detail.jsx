/** 项目详情：概览统计、标签页与事实弹窗/详情侧栏的统一入口。 */
import { Button as FluidButton } from '../../components/fluid/Button';
import { useCallback, useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Space } from '@douyinfe/semi-ui';
import { DisplayBadge } from '../../components/fluid/DisplayBadge';
import { RefreshButton } from '../../components/fluid/RefreshButton';
import { TabsPanel, UnderlinedTabs } from '../../components/fluid/UnderlinedTabs';
import { typeClass } from '../../components/fluid/vendor/type-scale';
import { api } from '../../lib/http';
import { useT } from '../../lib/i18n';
import { useAuth } from '../../lib/auth';
import { useResource } from '../../components/hooks';
import { ErrorBanner, SectionCard, StatGrid } from '../../components/ui';
import { formatDateTime } from '../../lib/format';
import FactsPanel from './facts-panel';
import FactGraphPanel from './fact-graph';
import ConversationsPanel from './conversations-panel';
import SettingsPanel from './settings-panel';
import FactFormModal from './fact-form';
import FactDetailSheet from './fact-detail';
import AssetEditorModal from '../asset-library/components/AssetEditorModal';
import { errorProp } from './helpers';

const caption = `project-detail-meta ${typeClass('caption')}`;
const tabKeys = ['facts', 'graph', 'conversations', 'settings'];

function ProjectSummaryBadge({ tone, children }) {
    return <DisplayBadge className="project-detail-badge" tone={tone} style={{
        color: `rgb(var(--semi-${tone}-8))`,
        backgroundColor: `rgba(var(--semi-${tone}-5), 0.15)`
    }}>{children}</DisplayBadge>;
}

export default function ProjectDetail({ projectId, tab, refreshToken = 0, onTabChange, onChanged, onDeleted }) {
    const t = useT();
    const tabsId = useId();
    const navigate = useNavigate();
    const { hasPermission } = useAuth();
    const canWrite = hasPermission('project:write');
    const canDelete = hasPermission('project:delete');

    const [revision, setRevision] = useState(0);
    const [factForm, setFactForm] = useState({ visible: false, factKey: '' });
    const [addingAsset, setAddingAsset] = useState(false);
    const [factDetail, setFactDetail] = useState('');

    const project = useResource(() => api.get(`/projects/${projectId}`), [projectId, revision, refreshToken]);
    const stats = useResource(() => api.get(`/projects/${projectId}/stats`), [projectId, revision, refreshToken]);

    const bump = useCallback(() => {
        setRevision(value => value + 1);
        onChanged?.();
    }, [onChanged]);

    const openFactForm = useCallback(factKey => setFactForm({ visible: true, factKey: factKey || '' }), []);
    const openFactDetail = useCallback(factKey => setFactDetail(factKey || ''), []);

    const selectedIndex = tabKeys.indexOf(tab || 'facts');

    const metrics = [
        { id: 'facts', label: t('projects.facts', null, '事实'), value: stats.data?.fact_count ?? '—', loading: stats.loading },
        { id: 'vulns', label: t('projects.vulnerabilityManagement', null, '漏洞'), value: stats.data?.vuln_count ?? '—', loading: stats.loading },
        { id: 'conversations', label: t('projects.tabConversations', null, '关联对话'), value: stats.data?.conversation_count ?? '—', loading: stats.loading },
        {
            id: 'sparse',
            label: t('projects.factBodySparse', null, '待补全'),
            value: stats.data?.sparse_fact_count ?? '—',
            tone: (stats.data?.sparse_fact_count || 0) > 0 ? 'warning' : undefined,
            loading: stats.loading
        }
    ];

    const current = project.data;

    return (
        <div className="project-detail">
            <div className="project-detail-summary">
                <ErrorBanner error={errorProp(project.error)} onRetry={project.reload} />
                <SectionCard className="project-detail-head">
                    <div className="project-detail-head-main">
                        <div className="cs-fluid-scope">
                            <div className="project-detail-title-row">
                                <h4 className="project-detail-title">
                                    {current?.name || t('projects.projectNotFound', null, '项目不存在')}
                                </h4>
                                {current?.pinned ? <ProjectSummaryBadge tone="blue">{t('projects.pinned', null, '置顶')}</ProjectSummaryBadge> : null}
                                <ProjectSummaryBadge tone={(current?.status || 'active') === 'archived' ? 'grey' : 'green'}>
                                    {(current?.status || 'active') === 'archived'
                                        ? t('projects.statusArchived', null, '已归档')
                                        : t('projects.statusActive', null, '进行中')}
                                </ProjectSummaryBadge>
                            </div>
                            {current?.description
                                ? <p className={`project-detail-desc ${typeClass('body')}`}>{current.description}</p>
                                : <span className={caption}>{t('projects.noProjectDescription', null, '暂无项目描述')}</span>}
                            <span className={caption}>
                                {t('projects.updatedPrefix', { time: formatDateTime(current?.updated_at) }, `更新于 ${formatDateTime(current?.updated_at)}`)}
                                {' · '}ID: <code>{projectId}</code>
                            </span>
                        </div>
                    </div>
                    <Space wrap>
                        {current && hasPermission('asset:write') && (
                            <Button onClick={() => setAddingAsset(true)}>{t('assets.addAsset', null, '新增资产')}</Button>
                        )}
                        {current && hasPermission('asset:read') && (
                            <FluidButton variant="secondary" className="project-read-button" onClick={() => navigate(`/asset-library?project_id=${encodeURIComponent(projectId)}`)}>
                                {t('assets.projectAssets', null, '项目资产')}
                            </FluidButton>
                        )}
                        <RefreshButton
                            variant="ghost"
                            appearance="legacy-ghost-icon"
                            iconLabel={t('common.refresh', null, '刷新')}
                            busy={project.loading || stats.loading}
                            onClick={() => { project.reload(); stats.reload(); }}
                        />
                        <Button type="primary" disabled={!canWrite} onClick={() => openFactForm('')}>
                            {t('projects.addFactCta', null, '+ 添加事实')}
                        </Button>
                    </Space>
                </SectionCard>

                <StatGrid metrics={metrics} columns={4} />

                <UnderlinedTabs
                    labels={[
                        t('projects.tabFacts', null, '事实黑板'),
                        t('projects.tabGraph', null, '攻击路径'),
                        t('projects.tabConversations', null, '关联对话'),
                        t('projects.tabSettings', null, '设置')
                    ]}
                    selectedIndex={selectedIndex}
                    idPrefix={tabsId}
                    onSelect={index => onTabChange?.(tabKeys[index])}
                />
            </div>

            <TabsPanel className="project-detail-panel" index={0} selectedIndex={selectedIndex} idPrefix={tabsId}>
                <FactsPanel
                    projectId={projectId}
                    canWrite={canWrite}
                    revision={revision}
                    onAddFact={() => openFactForm('')}
                    onEditFact={openFactForm}
                    onViewFact={openFactDetail}
                    onMutated={bump}
                />
            </TabsPanel>

            <TabsPanel className="project-detail-panel" index={1} selectedIndex={selectedIndex} idPrefix={tabsId}>
                <FactGraphPanel
                    projectId={projectId}
                    canWrite={canWrite}
                    revision={revision}
                    onOpenFact={openFactDetail}
                    onEditFact={openFactForm}
                    onAddFact={() => openFactForm('')}
                    onChanged={bump}
                />
            </TabsPanel>

            <TabsPanel className="project-detail-panel" index={2} selectedIndex={selectedIndex} idPrefix={tabsId}>
                <ConversationsPanel projectId={projectId} canWrite={canWrite} onChanged={bump} />
            </TabsPanel>

            <TabsPanel className="project-detail-panel" index={3} selectedIndex={selectedIndex} idPrefix={tabsId}>
                <SettingsPanel
                    project={current}
                    canWrite={canWrite}
                    canDelete={canDelete}
                    onChanged={bump}
                    onDeleted={id => onDeleted?.(id)}
                />
            </TabsPanel>

            {addingAsset && current && hasPermission('asset:write') && (
                <AssetEditorModal visible defaultProjectId={projectId} fixedProject
                    projects={[current]} onClose={() => setAddingAsset(false)} />
            )}

            <FactFormModal
                visible={factForm.visible}
                projectId={projectId}
                factKey={factForm.factKey}
                onCancel={() => setFactForm({ visible: false, factKey: '' })}
                onSaved={() => {
                    setFactForm({ visible: false, factKey: '' });
                    bump();
                }}
            />

            <FactDetailSheet
                projectId={projectId}
                factKey={factDetail}
                visible={Boolean(factDetail)}
                canWrite={canWrite}
                revision={revision}
                onClose={() => setFactDetail('')}
                onEdit={factKey => {
                    setFactDetail('');
                    openFactForm(factKey);
                }}
            />

        </div>
    );
}
