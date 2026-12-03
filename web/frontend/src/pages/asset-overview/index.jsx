import { FluidDataTable } from '../../components/fluid/FluidDataTable';
import { ProgressTrack } from '../../components/fluid/ProgressTrack';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { Button as FluidButton } from '../../components/fluid/Button';
import { Banner, BannerTitle } from '../../components/fluid/vendor/banner';
import { typeClass } from '../../components/fluid/vendor/type-scale';
/** 资产概览：统计卡、协议分布、扫描覆盖、最近资产。 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Space } from '@douyinfe/semi-ui';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { RadioGroup } from '@base-ui/react/radio-group';
import { Radio } from '@base-ui/react/radio';
import { IconSearch } from '@douyinfe/semi-icons';
import { api } from '../../lib/http';
import { useAuth } from '../../lib/auth';
import { formatNumber, relativeTime } from '../../lib/format';
import { useI18n, useT } from '../../lib/i18n';
import { useResource } from '../../components/hooks';
import {
    ErrorBanner, PageHeader, SectionCard, StatGrid
} from '../../components/ui';
import { ProtocolTag, RiskTag, TooltipText } from '../asset-library/components/AssetBits';
import { assetTargetLabel } from '../asset-library/components/assetTarget';
import './page.css';

function OverviewText({ children, muted = false, strong = false, className = '' }) {
    const tone = muted ? ' asset-overview-text-muted' : '';
    const size = strong ? ' asset-overview-text-emphasis' : '';
    return (
        <span className={`asset-overview-text${tone}${size}${className ? ` ${className}` : ''}`}>
            {strong ? <strong>{children}</strong> : children}
        </span>
    );
}

const PERIODS = [
    { value: 7, label: '7 天' },
    { value: 30, label: '30 天' },
    { value: 90, label: '90 天' }
];

function PeriodSelector({ value, onChange }) {
    const { lang } = useI18n();
    return (
        <DirectionProvider direction={lang === 'ar-SA' ? 'rtl' : 'ltr'}>
            <RadioGroup className="asset-overview-period" value={value}
                onValueChange={value => onChange({ target: { value } })}>
                {PERIODS.map(({ value, label }) => (
                    <Radio.Root className="asset-overview-period-option" key={value} value={value}>
                        <span>{label}</span>
                    </Radio.Root>
                ))}
            </RadioGroup>
        </DirectionProvider>
    );
}

function percentOf(count, total) {
    const value = Number(count || 0);
    const base = Number(total || 0);
    if (!base) return 0;
    return Math.round((value / base) * 1000) / 10;
}

export default function AssetOverviewPage() {
    const t = useT();
    const navigate = useNavigate();
    const { hasPermission, hasAnyPermission } = useAuth();
    const canRead = hasPermission('asset:read');
    const canCollect = hasAnyPermission(['asset:read', 'fofa:execute']);
    const [days, setDays] = useState(30);

    const statsRes = useResource(() => api.get('/assets/stats', { days }), [days], { skip: !canRead });
    const recentRes = useResource(
        () => api.get('/assets', { page: 1, page_size: 10, sort_by: 'last_seen_at', sort_order: 'desc' }),
        [],
        { skip: !canRead }
    );

    const stats = statsRes.data || {};
    const coverage = stats.coverage || {};
    const protocols = Array.isArray(stats.protocols) ? stats.protocols : [];
    const protocolTotal = useMemo(
        () => protocols.reduce((sum, item) => sum + Number(item.count || 0), 0),
        [protocols]
    );
    const recentAssets = Array.isArray(recentRes.data?.assets) ? recentRes.data.assets : [];

    const metrics = [
        {
            id: 'total',
            label: t('assets.totalAssets', null, '资产总数'),
            value: formatNumber(stats.total || 0),
            detail: t('assets.totalAssetsHint', null, '当前纳入持续监测的资产'),
            loading: statsRes.loading
        },
        {
            id: 'ips',
            label: t('assets.ipCount', null, 'IP 数量'),
            value: formatNumber(stats.ips || 0),
            loading: statsRes.loading
        },
        {
            id: 'domains',
            label: t('assets.domainCount', null, '域名数量'),
            value: formatNumber(stats.domains || 0),
            loading: statsRes.loading
        },
        {
            id: 'ports',
            label: t('assets.portCount', null, '端口数量'),
            value: formatNumber(stats.ports || 0),
            loading: statsRes.loading
        },
        {
            id: 'protocols',
            label: t('assets.serviceTypes', null, '服务类型'),
            value: formatNumber(protocols.length),
            detail: protocols[0] ? `${t('assets.topProtocol', null, '主要协议')}：${protocols[0].name}` : undefined,
            loading: statsRes.loading
        },
        {
            id: 'recent',
            label: t('assets.recentCount', null, '近 7 天发现'),
            value: formatNumber(stats.recent || 0),
            detail: t('assets.recentShare', { percent: percentOf(stats.recent, stats.total) }, `占当前资产总量的 ${percentOf(stats.recent, stats.total)}%`),
            loading: statsRes.loading
        }
    ];

    const goLibrary = asset => {
        const params = new URLSearchParams({ id: asset.id });
        if (asset.project_id) params.set('project_id', asset.project_id);
        else params.set('scope', 'unassigned');
        navigate(`/asset-library?${params}`);
    };

    const columns = [
        {
            title: t('assets.target', null, '目标'),
            dataIndex: 'host',
            render: (_, record) => (
                <div className="asset-overview-target">
                    <TooltipText text={assetTargetLabel(record)} max={34} />
                    <OverviewText muted>{[record.ip, record.domain].filter(Boolean).join(' · ') || '—'}</OverviewText>
                </div>
            )
        },
        {
            title: t('assets.service', null, '服务'),
            dataIndex: 'protocol',
            width: 150,
            render: (_, record) => <ProtocolTag protocol={record.protocol} port={record.port} />
        },
        {
            title: t('assets.source', null, '来源'),
            dataIndex: 'source',
            width: 120,
            render: value => <TooltipText text={value} max={14} />
        },
        {
            title: t('assets.riskLevel', null, '风险等级'),
            dataIndex: 'risk_level',
            width: 120,
            render: (_, record) => <RiskTag asset={record} />
        },
        {
            title: t('assets.lastSeen', null, '最近发现'),
            dataIndex: 'last_seen_at',
            width: 130,
            render: value => <OverviewText>{relativeTime(value, t)}</OverviewText>
        },
        {
            title: t('common.actions', null, '操作'),
            dataIndex: 'id',
            width: 100,
            render: (_, record) => (
                <FluidButton variant="ghost" size="compact" onClick={() => goLibrary(record)}>
                    {t('common.view', null, '查看')}
                </FluidButton>
            )
        }
    ];

    const coverageItems = [
        { label: t('assets.scannedAssets', null, '已扫描资产'), value: formatNumber(coverage.scanned || 0) },
        { label: t('assets.recentlyScanned', null, '近 30 天覆盖'), value: formatNumber(coverage.scanned_30d || 0) },
        { label: t('assets.neverScanned', null, '从未扫描'), value: formatNumber(coverage.never_scanned || 0) },
        { label: t('assets.staleScans', null, '超过 30 天未扫描'), value: formatNumber(coverage.stale || 0) }
    ];

    return (
        <div className="asset-overview-page">
            <PageHeader
                title={t('assets.overviewTitle', null, '资产概览')}
                description="汇总资产规模、服务类型、扫描覆盖与最近发现情况。"
                extra={(
                    <Space>
                        <PeriodSelector
                            value={days}
                            onChange={event => setDays(Number(event.target.value) || 30)}
                        />
                        <FluidButton variant="secondary" leadingIcon={RefreshCw} onClick={() => { statsRes.reload(); recentRes.reload(); }}>
                            {t('common.refresh', null, '刷新')}
                        </FluidButton>
                        <FluidButton variant="secondary" leadingIcon={ArrowRight} onClick={() => navigate('/asset-library')}>
                            {t('assets.viewLibrary', null, '查看资产库')}
                        </FluidButton>
                        {canCollect && (
                            <Button theme="solid" type="primary" icon={<IconSearch />} onClick={() => navigate('/info-collect')}>
                                {t('nav.infoCollect', null, '信息收集')}
                            </Button>
                        )}
                    </Space>
                )}
            />
            {!canRead && (
                <div className="cs-fluid-scope">
                    <Banner status="warning" contrast="high" size="compact" className="asset-overview-warning"
                        style={{ backgroundImage: 'none', backgroundColor: 'var(--semi-color-warning-light-default)' }}>
                        <BannerTitle style={{ fontVariationSettings: 'normal' }}>
                            {t('assets.readDenied', null, '当前账号没有 asset:read 权限，无法读取资产统计；请联系管理员授权。')}
                        </BannerTitle>
                    </Banner>
                </div>
            )}
            {canRead && <ErrorBanner error={statsRes.error} onRetry={() => statsRes.reload()} />}
            {canRead && <StatGrid metrics={metrics} columns={6} />}

            {canRead && (<div className="asset-overview-columns">
                <SectionCard
                    className="asset-overview-card"
                    title={t('assets.protocolDistribution', null, '协议分布')}
                    description={t('assets.protocolDistributionHint', null, '按已识别服务查看资产暴露构成')}
                    extra={<OverviewText muted>{t('assets.protocolKinds', { count: protocols.length }, `${protocols.length} 种协议`)}</OverviewText>}
                >
                    {protocols.length === 0 ? (
                        <div className="cs-fluid-scope">
                            <div className="asset-overview-empty" role="status">
                                <h6 className={typeClass('title')}>{t('common.noData', null, '暂无数据')}</h6>
                            </div>
                        </div>
                    ) : (
                        <div className="asset-overview-bars">
                            {protocols.map(item => {
                                const percent = percentOf(item.count, stats.total || protocolTotal);
                                return (
                                    <div className="asset-overview-bar-row" key={item.name}>
                                        <OverviewText className="asset-overview-bar-label">
                                            {item.name || 'unknown'}
                                        </OverviewText>
                                        <ProgressTrack value={percent} label={item.name || 'unknown'} fill="var(--semi-color-primary)" />
                                        <OverviewText muted className="asset-overview-bar-value">
                                            {formatNumber(item.count || 0)} · {percent}%
                                        </OverviewText>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </SectionCard>

                <SectionCard
                    className="asset-overview-card"
                    title={t('assets.scanCoverage', null, '扫描覆盖')}
                    description={t('assets.scanCoverageHint', null, '识别未扫描与长期未复查的资产缺口')}
                    extra={<OverviewText muted>{t('assets.coverageMeta', { scanned: coverage.scanned || 0, total: stats.total || 0 }, `${coverage.scanned || 0} / ${stats.total || 0} 已覆盖`)}</OverviewText>}
                >
                    <div className="asset-overview-coverage">
                        <div className="asset-overview-coverage-main">
                            <OverviewText muted>{t('assets.overallCoverage', null, '总体覆盖率')}</OverviewText>
                            <ProgressTrack value={coverage.rate}
                                label={t('assets.overallCoverage', null, '总体覆盖率')} />
                        </div>
                        <div className="asset-overview-coverage-grid">
                            {coverageItems.map(item => (
                                <div key={item.label} className="asset-overview-coverage-item">
                                    <OverviewText muted>{item.label}</OverviewText>
                                    <OverviewText strong>{item.value}</OverviewText>
                                </div>
                            ))}
                        </div>
                    </div>
                </SectionCard>
                <SectionCard
                    className="asset-overview-card"
                    title="观察覆盖"
                    description="有成功回执的测评观察，或带成功工具回执的已确认项目事实。同一资产只计一次，不替代上面的扫描覆盖。"
                    extra={<OverviewText muted>{`${stats.observation?.observed || 0} / ${stats.observation?.total || stats.total || 0}`}</OverviewText>}
                >
                    <div className="asset-overview-coverage">
                        <OverviewText muted>已有观察证据</OverviewText>
                        <ProgressTrack value={stats.observation?.rate} label="已有观察证据" />
                    </div>
                </SectionCard>
            </div>)}

            {canRead && (<SectionCard
                title={t('assets.recentAssets', null, '最近资产')}
                description="按最近发现时间排列的前 10 条资产。"
                extra={(
                    <FluidButton variant="ghost" onClick={() => navigate('/asset-library')}>
                        {t('assets.viewLibrary', null, '查看资产库')}
                    </FluidButton>
                )}
            >
                <ErrorBanner error={recentRes.error} onRetry={() => recentRes.reload()} />
                <FluidDataTable label={t('assets.recentAssets', null, '最近资产')}
                    columns={columns}
                    dataSource={recentAssets}
                    loading={recentRes.loading}
                    rowKey="id"
                    pagination={false}
                    onRefresh={() => recentRes.reload()}
                    emptyText={t('common.noData', null, '暂无数据')}
                />
            </SectionCard>)}
        </div>
    );
}
