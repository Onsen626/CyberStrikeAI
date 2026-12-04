import { FluidDataTable } from '../../../components/fluid/FluidDataTable';
import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { Space } from '@douyinfe/semi-ui';
import { Combobox } from '@base-ui/react/combobox';
import './usage-picker.css';
import { Check, ChevronDown, RefreshCw, X } from '../../../components/icons';
import { Button } from '../../../components/fluid/Button';
import { Input } from '../../../components/fluid/forms/TextFields';
import { Select as FluidSelect, SelectContent, SelectItem, SelectTrigger } from '../../../components/fluid/vendor/base/select';
import './token-usage-filters.css';
import './token-usage-display.css';
import { DisplayBadge } from '../../../components/fluid/DisplayBadge';
import { api } from '../../../lib/http';
import { useAuth } from '../../../lib/auth';
import { useT } from '../../../lib/i18n';
import { useDebounced, useResource } from '../../../components/hooks';
import {
    ErrorBanner, SectionCard, StatGrid
} from '../../../components/ui';
import { formatDateTime, formatNumber, truncate } from '../../../lib/format';
import { LoadingBlock, PermissionBanner } from './common';

function SummaryBadge({ tone, children }) {
    return <DisplayBadge tone={tone} className="usage-summary-badge" style={{
        backgroundColor: `rgba(var(--semi-${tone}-5), 0.15)`,
        color: `rgb(var(--semi-${tone}-8))`
    }}>{children}</DisplayBadge>;
}

function count(value) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? Math.trunc(number) : 0;
}

function cacheRate(summary) {
    const input = count(summary?.promptTokens);
    const cached = count(summary?.cachedTokens);
    if (!input) return '—';
    return `${(Math.min(cached, input) / input * 100).toFixed(1)}%`;
}

const BREAKDOWN_COLUMNS = [
    ['events', 'settingsDisplay.events', '记录数'],
    ['modelCalls', 'dashboard.usageCalls', '模型调用'],
    ['promptTokens', 'dashboard.usageInput', '输入令牌'],
    ['completionTokens', 'dashboard.usageOutput', '输出令牌'],
    ['totalTokens', 'dashboard.usageTotal', '总令牌数'],
    ['cachedTokens', 'dashboard.usageCacheRead', '缓存读取']
];

function breakdownColumns(t, firstTitle) {
    return [
        { title: firstTitle, dataIndex: 'key', render: (value, row) => <strong className="usage-breakdown-label">{row.label || value || '—'}</strong> },
        ...BREAKDOWN_COLUMNS.map(([dataIndex, key, fallback]) => ({
            title: t(key, null, fallback),
            dataIndex,
            align: 'right',
            render: value => formatNumber(count(value))
        }))
    ];
}

// The remote list supplies its own matches; typing and opening are separate GET triggers.
function ConversationPicker({ labelledBy, placeholder, options, selected, open, query, loading, onOpen, onSearch, onSelect }) {
    const anchor = useRef(null);
    const t = useT();
    return <Combobox.Root items={loading ? [] : options} filter={null} autoHighlight="always" loopFocus openOnInputClick
        value={selected} isItemEqualToValue={(a, b) => a.value === b.value}
        open={open} onOpenChange={onOpen} inputValue={open ? query : selected?.label || ''}
        onInputValueChange={(text, details) => {
            if (['input-change', 'clear-press'].includes(details.reason)) onSearch(text);
        }}
        onValueChange={(next, details) => {
            // Erasing search text keeps the selected scope until the clear control is pressed.
            if (details.reason !== 'input-clear') onSelect(next);
        }}>
        <Combobox.InputGroup ref={anchor} className="settings-token-conversation usage-picker">
            <Combobox.Input render={<Input />} aria-labelledby={labelledBy}
                onBeforeInput={event => { if (!open) event.preventDefault(); }}
                placeholder={selected?.label || placeholder}
                onKeyDown={event => {
                    if (!open && event.key === 'Enter') { event.preventDefault(); onOpen(true); }
                }} />
            <Combobox.Trigger tabIndex={-1} aria-label={placeholder}><ChevronDown size={16} /></Combobox.Trigger>
            {(selected || query) && <Combobox.Clear className="usage-picker-clear" aria-label={t('assets.clearSelection', null, '清除选择')}>
                <X size={14} />
            </Combobox.Clear>}
        </Combobox.InputGroup>
        <Combobox.Portal><Combobox.Positioner anchor={anchor} sideOffset={4} className="usage-picker-positioner">
            <Combobox.Popup className="usage-picker-popup">
                {loading ? <span role="status">{t('common.loading', null, '加载中…')}</span> :
                    <Combobox.Empty>{t('common.noData', null, '暂无数据')}</Combobox.Empty>}
                <Combobox.List>{option => <Combobox.Item key={option.value} value={option}>
                    <span>{option.label}</span><Combobox.ItemIndicator><Check size={14} /></Combobox.ItemIndicator>
                </Combobox.Item>}</Combobox.List>
            </Combobox.Popup>
        </Combobox.Positioner></Combobox.Portal>
    </Combobox.Root>;
}

function NumberFilter({ labelledBy, value, onChange, options, format, width }) {
    return <div className="cs-fluid-scope">
        <FluidSelect value={String(value)} onValueChange={next => onChange(Number(next))}>
            <SelectTrigger aria-labelledby={labelledBy} style={{ width, minWidth: 0, height: 32 }} />
            <SelectContent>{options.map((option, index) =>
                <SelectItem key={option} index={index} value={String(option)}>{format(option)}</SelectItem>
            )}</SelectContent>
        </FluidSelect>
    </div>;
}

export default function TokenUsageSection() {
    const t = useT();
    const { hasPermission } = useAuth();
    const canReadOverall = hasPermission('dashboard:read');
    const canReadConversation = hasPermission('chat:read');
    const filtersId = useId();
    const projectField = useRef(null);
    const [overallDays, setOverallDays] = useState(7);
    const [conversationDays, setConversationDays] = useState(365);
    const [limit, setLimit] = useState(20);
    const [projectInput, setProjectInput] = useState('');
    const projectId = useDebounced(projectInput.trim(), 400);
    const [selectedConversation, setSelectedConversation] = useState(null);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [pickerInput, setPickerInput] = useState('');
    const conversationSearch = useDebounced(pickerInput.trim(), 300);
    const conversationId = canReadConversation ? selectedConversation?.value : undefined;
    const days = conversationId ? conversationDays : overallDays;
    const canQueryUsage = Boolean(conversationId) || canReadOverall;
    const loadPicker = canReadConversation && pickerOpen;
    const picker = useResource(async () => {
        const result = await api.get('/conversations', { search: conversationSearch || undefined, limit: 50 });
        return (result?.conversations || []).map(conversation => ({
            value: conversation.id,
            label: [
                conversation.title || t('chat.untitled', null, '未命名对话'),
                formatDateTime(conversation.updatedAt || conversation.createdAt)
            ].join(' · ')
        }));
    }, [loadPicker, conversationSearch, t], { skip: !loadPicker });
    const pickerOptions = picker.data || [];
    const options = selectedConversation && !pickerOptions.some(option => option.value === selectedConversation.value)
        ? [selectedConversation, ...pickerOptions]
        : pickerOptions;

    const usageProjectId = conversationId ? undefined : projectId || undefined;
    const scopeKey = conversationId ? ['conversation', conversationId].join(':') : usageProjectId || '';
    const loader = useCallback(async () => ({
        scopeKey,
        result: conversationId
            ? await api.get(`/conversations/${encodeURIComponent(conversationId)}/token-usage`, { days, limit })
            : await api.get('/usage/tokens', { days, limit, project_id: usageProjectId })
    }), [conversationId, days, limit, scopeKey, usageProjectId]);
    const usage = useResource(loader, [loader, canQueryUsage], { skip: !canQueryUsage });
    const data = canQueryUsage && scopeKey === usage.data?.scopeKey ? usage.data.result : null;

    const summary = data?.summary || {};
    const metrics = useMemo(() => ([
        { id: 'total', label: t('tokenUsageUI.usageTotal', null, '总 Token'), value: formatNumber(count(summary.totalTokens)) },
        { id: 'input', label: t('tokenUsageUI.usageInput', null, '输入 Token'), value: formatNumber(count(summary.promptTokens)) },
        { id: 'output', label: t('tokenUsageUI.usageOutput', null, '输出 Token'), value: formatNumber(count(summary.completionTokens)) },
        { id: 'cache', label: t('tokenUsageUI.usageCacheRead', null, '缓存读取'), value: formatNumber(count(summary.cachedTokens)) },
        { id: 'cacheWrite', label: t('tokenUsageUI.usageCacheWrite', null, '缓存写入'), value: formatNumber(count(summary.cacheWriteTokens)) },
        { id: 'reasoning', label: t('tokenUsageUI.usageReasoning', null, '推理 Token'), value: formatNumber(count(summary.reasoningTokens)) },
        { id: 'calls', label: t('tokenUsageUI.usageCalls', null, '模型调用'), value: formatNumber(count(summary.modelCalls)) },
        {
            id: 'rate',
            label: t('tokenUsageUI.usageCacheRate', null, '缓存命中率'),
            value: cacheRate(summary),
            detail: t('tokenUsageUI.cacheNote', null, '缓存读取是输入的一部分，不重复计入总量')
        }
    ]), [summary, t]);

    if (!canReadOverall && !canReadConversation) {
        return <PermissionBanner permission="dashboard:read" label={t('settings.nav.tokenUsage', null, '读取 Token 用量')} />;
    }

    const byDay = Array.isArray(data?.byDay) ? data.byDay : [];
    const byModel = Array.isArray(data?.byModel) ? data.byModel : [];
    const recent = Array.isArray(data?.recent) ? data.recent : [];
    const today = data?.today || {};
    const pickerLabel = t('tokenUsageUI.selectConversation', null, '搜索并选择会话');

    return (
        <>
            {canQueryUsage && <ErrorBanner error={usage.error} onRetry={usage.reload} />}
            <SectionCard
                title={t('settings.nav.tokenUsage', null, 'Token 用量')}
            >
                <div className="settings-token-filters">
                    {canReadConversation && (
                        <>
                            <span id={filtersId + '-conversation'} hidden>{pickerLabel}</span>
                            <ConversationPicker labelledBy={filtersId + '-conversation'} placeholder={pickerLabel}
                                selected={selectedConversation} options={options} open={pickerOpen} query={pickerInput}
                                loading={picker.loading} onSearch={setPickerInput} onSelect={setSelectedConversation}
                                onOpen={open => {
                                    setPickerOpen(open);
                                    if (!open) setPickerInput('');
                                }} />
                        </>
                    )}
                    <span id={filtersId + '-days'} hidden>{t('settings.usageDays', null, '时间范围')}</span>
                    <NumberFilter labelledBy={filtersId + '-days'} value={days}
                        onChange={conversationId ? setConversationDays : setOverallDays}
                        width={120} options={[7, 30, 90, 365]}
                        format={value => t('tokenUsageUI.periodDays', { count: value }, `${value} 天`)} />
                    <span id={filtersId + '-limit'} hidden>{t('tokenUsageUI.recentTitle', null, '最近记录')}</span>
                    <NumberFilter labelledBy={filtersId + '-limit'} value={limit} onChange={setLimit}
                        width={130} options={[20, 50, 100, 200]}
                        format={value => t('tokenUsageUI.recentLimit', { count: value }, `最近 ${value} 条`)} />
                    {canReadOverall && !conversationId && (
                        <span className="usage-project-field">
                            <Input ref={projectField} value={projectInput} onChange={event => setProjectInput(event.target.value)}
                                placeholder={t('settingsDisplay.projectIdOptional', null, '项目 ID（可选）')} />
                            {projectInput && <Button variant="ghost" className="usage-project-clear" tabIndex={-1}
                                aria-label={t('common.clearSearch', null, '清除搜索')}
                                onClick={() => { setProjectInput(''); projectField.current?.focus(); }}><X size={14} /></Button>}
                        </span>
                    )}
                    <Button variant="secondary" leadingIcon={RefreshCw} style={{ height: 32 }}
                        onClick={usage.reload} loading={usage.loading} disabled={!canQueryUsage}>
                        {t('common.refresh', null, '刷新')}
                    </Button>
                </div>
                {canReadConversation && <ErrorBanner error={picker.error} onRetry={picker.reload} />}
                {canQueryUsage && (usage.loading || !usage.error) && !data && <LoadingBlock rows={3} />}
                {data && (
                    <>
                        <StatGrid metrics={metrics} columns={4} />
                        <Space spacing={8} wrap>
                            <SummaryBadge tone="blue">
                                {t('tokenUsageUI.todayTotal', { total: formatNumber(count(today.totalTokens)) }, `今日 ${formatNumber(count(today.totalTokens))} tokens`)}
                            </SummaryBadge>
                            <SummaryBadge tone="grey">
                                {t('tokenUsageUI.todayCalls', { calls: formatNumber(count(today.modelCalls)) }, `今日 ${formatNumber(count(today.modelCalls))} 次模型调用`)}
                            </SummaryBadge>
                            <SummaryBadge tone="green">
                                {t('tokenUsageUI.todayCache', { rate: cacheRate(today) }, `今日缓存命中 ${cacheRate(today)}`)}
                            </SummaryBadge>
                        </Space>
                    </>
                )}
            </SectionCard>

            {data && (
                <>
                    <SectionCard title={t('tokenUsageUI.trendTitle', null, '每日用量')}>
                        <FluidDataTable label={t('tokenUsageUI.trendTitle', null, '每日用量')}
                            columns={breakdownColumns(t, t('tokenUsageUI.colDay', null, '日期'))}
                            dataSource={byDay}
                            rowKey="key"
                            loading={usage.loading}
                            pagination={false}
                            emptyText={t('tokenUsageUI.noDailyData', null, '暂无每日用量记录')}
                        />
                    </SectionCard>

                    <SectionCard title={t('tokenUsageUI.modelTitle', null, '按模型')}>
                        <FluidDataTable label={t('tokenUsageUI.modelTitle', null, '按模型')}
                            columns={breakdownColumns(t, t('tokenUsageUI.colModel', null, '模型'))}
                            dataSource={byModel}
                            rowKey="key"
                            loading={usage.loading}
                            pagination={false}
                            emptyText={t('common.noData', null, '暂无数据')}
                        />
                    </SectionCard>

                    <SectionCard title={t('tokenUsageUI.recentTitle', null, '最近记录')}>
                        <FluidDataTable label={t('tokenUsageUI.recentTitle', null, '最近记录')}
                            columns={[
                                {
                                    title: t('tokenUsageUI.colTime', null, '时间'),
                                    dataIndex: 'createdAt',
                                    width: 180,
                                    render: value => formatDateTime(value)
                                },
                                { title: t('tokenUsageUI.colModel', null, '模型'), dataIndex: 'model', render: value => value || '—' },
                                { title: t('settingsDisplay.usageSource', null, '用量来源'), dataIndex: 'source', render: value => value || '—' },
                                { title: t('settingsDisplay.orchestration', null, '协作方式'), dataIndex: 'orchestration', render: value => value || '—' },
                                {
                                    title: t('settingsDisplay.tokensBreakdown', null, '输入 / 输出 / 总令牌数'),
                                    align: 'right',
                                    render: (_, row) => `${formatNumber(count(row.promptTokens))} / ${formatNumber(count(row.completionTokens))} / ${formatNumber(count(row.totalTokens))}`
                                },
                                {
                                    title: t('settingsDisplay.conversation', null, '对话'),
                                    dataIndex: 'conversationId',
                                    width: 200,
                                    render: value => <span className="usage-record-reference">{truncate(value || '—', 18)}</span>
                                }
                            ]}
                            dataSource={recent}
                            rowKey="id"
                            loading={usage.loading}
                            pagination={{ client: true, pageSize: 10, showSizeChanger: false }}
                            emptyText={t('common.noData', null, '暂无数据')}
                        />
                    </SectionCard>
                </>
            )}
        </>
    );
}
