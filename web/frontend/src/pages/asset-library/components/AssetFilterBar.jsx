/** 资产库筛选栏：只显示筛选条件，查询与项目范围仍由页面管理。 */
import { useRef } from 'react';
import { Search, X } from '../../../components/icons';
import { Button } from '../../../components/fluid/Button';
import { Input } from '../../../components/fluid/forms/TextFields';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '../../../components/fluid/vendor/base/accordion';
import { Combobox, ComboboxInput, ComboboxContent, ComboboxList, ComboboxItem, ComboboxEmpty } from '../../../components/fluid/vendor/base/combobox';
import { AssetChoice } from './AssetChoice';
import { useT } from '../../../lib/i18n';
import {
    CRITICALITY_OPTIONS, ENVIRONMENT_OPTIONS, PROTOCOL_OPTIONS, RISK_OPTIONS,
    SCAN_STATE_OPTIONS, SORT_OPTIONS, STATUS_OPTIONS
} from './assetConstants';

const EMPTY_FILTERS = {
    q: '', protocol: '', source: '', tag: '',
    status: '', risk_level: '', environment: '', criticality: '',
    ip: '', domain: '', port: '', scan: '', sort: 'last_seen_at:desc'
};

export function emptyAssetFilters() {
    return { ...EMPTY_FILTERS };
}

function SearchChoice({ label, options, value, onChange, disabled, loading, custom }) {
    const t = useT();
    const items = custom && value && !options.some(item => item.value === value)
        ? [...options, { label: value, value }] : options;
    return (
        <div className="asset-filter-field" aria-busy={loading || undefined}>
            <Combobox items={items} value={value} disabled={disabled} onValueChange={onChange}
                onCreate={custom ? text => ({ label: text, value: text }) : undefined}
                createLabel={text => text}>
                <ComboboxInput className="min-w-0" aria-label={label} placeholder={label} clearable={custom}
                    clearLabel={`${t('assets.clearSelection')}：${label}`} openLabel={`${t('common.expandPanel')}：${label}`} />
                <ComboboxContent className="asset-filter-menu">
                    <ComboboxEmpty>{loading ? t('common.loading') : t('common.noData')}</ComboboxEmpty>
                    <ComboboxList>{item => <ComboboxItem key={item.value} value={item.value}>{item.label}</ComboboxItem>}</ComboboxList>
                </ComboboxContent>
            </Combobox>
            {loading && <span role="status" className="asset-filter-loading">{t('common.loading')}</span>}
        </div>
    );
}

function TextFilter({ label, value, onChange, disabled, keyword, numeric }) {
    const t = useT();
    const input = useRef(null);
    return (
        <div className={`asset-filter-field asset-filter-text${keyword ? ' asset-library-filter-search' : ''}`}>
            {keyword && <Search size={16} aria-hidden="true" className="asset-filter-search-icon" />}
            <Input ref={input} value={value} placeholder={label} aria-label={label} disabled={disabled}
                inputMode={numeric ? 'numeric' : undefined}
                onChange={e => onChange(numeric ? e.target.value.replace(/\D/g, '') : e.target.value)} />
            {value && <Button variant="ghost" className="asset-filter-clear" disabled={disabled}
                aria-label={`${t('common.clearSearch')}：${label}`}
                onClick={() => { onChange(''); input.current?.focus(); }}><X size={14} /></Button>}
        </div>
    );
}

export default function AssetFilterBar({ scope, filters, onChange, onReset, disabled }) {
    const t = useT();
    const advancedCount = ['status', 'risk_level', 'environment', 'criticality', 'ip', 'domain', 'port', 'scan']
        .filter(key => filters[key]).length;
    const field = key => ({ value: filters[key], disabled, onChange: value => onChange({ [key]: value }) });
    return (
        <div className="cs-fluid-scope"><div className="asset-library-filters">
            <div className="asset-library-filter-row">
                <SearchChoice label={t('assets.scopeLabel')} options={scope.options} value={scope.value}
                    onChange={scope.onChange} disabled={disabled} loading={scope.loading} />
                <TextFilter {...field('q')} keyword label={t('assets.searchPlaceholder')} />
                <SearchChoice {...field('protocol')} custom options={PROTOCOL_OPTIONS} label={t('assets.assetType', null, '类型 / 协议')} />
                <TextFilter {...field('source')} label={t('assets.source')} />
                <TextFilter {...field('tag')} label={t('assets.tagsLabel')} />
                <Button variant="secondary" onClick={onReset} disabled={disabled}>{t('assets.resetFilters')}</Button>
            </div>
            <Accordion className="asset-library-filter-advanced w-full">
                <AccordionItem value="advanced">
                    <AccordionTrigger>{t('assets.advancedFilters')}{advancedCount ? `（${advancedCount}）` : ''}</AccordionTrigger>
                    <AccordionContent>
                        <div className="asset-library-filter-grid">
                            <AssetChoice {...field('status')} clearable label={t('assets.allStatuses')} options={STATUS_OPTIONS} />
                            <AssetChoice {...field('risk_level')} clearable label={t('assets.allRisks')} options={RISK_OPTIONS} />
                            <AssetChoice {...field('environment')} clearable label={t('assets.allEnvironments')} options={ENVIRONMENT_OPTIONS} />
                            <AssetChoice {...field('criticality')} clearable label={t('assets.allCriticalities')} options={CRITICALITY_OPTIONS} />
                            <TextFilter {...field('ip')} label="IP" />
                            <TextFilter {...field('domain')} label={t('assets.domain')} />
                            <TextFilter {...field('port')} numeric label={t('assets.port')} />
                            <AssetChoice {...field('scan')} label={t('assets.scanState')} options={SCAN_STATE_OPTIONS} />
                            <AssetChoice {...field('sort')} label={t('assets.sort')} options={SORT_OPTIONS} />
                        </div>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>
        </div></div>
    );
}
