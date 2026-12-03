/** 批量编辑：PUT /assets/bulk，仅提交填写的字段，空白保持原值。 */
import { useEffect, useMemo, useState } from 'react';
import { api, errorMessage } from '../../../lib/http';
import { useT } from '../../../lib/i18n';
import { FluidDrawer } from '../../../components/fluid/Drawer';
import { Input } from '../../../components/fluid/forms/TextFields';
import { Banner, BannerTitle } from '../../../components/fluid/vendor/banner';
import { typeClass } from '../../../components/fluid/vendor/type-scale';
import { toastSuccess } from '../../../components/ui';
import { CRITICALITY_OPTIONS, ENVIRONMENT_OPTIONS, STATUS_OPTIONS } from './assetConstants';
import { AssetChoice } from './AssetChoice';
import { splitTags } from './assetTarget';
import './asset-bulk-edit.css';

const EMPTY = {
    status: '', environment: '', criticality: '',
    responsible_person: '', department: '', business_system: '',
    add_tags: '', remove_tags: ''
};

function BulkTextInput({ label, value, onChange }) {
    return <Input className="asset-bulk-text-input" placeholder={label} aria-label={label}
        value={value} onChange={event => onChange(event.currentTarget.value)} />;
}

export default function AssetBulkEditModal({ visible, assetIds, onClose, onDone }) {
    const t = useT();
    const [values, setValues] = useState(EMPTY);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const ids = useMemo(() => (Array.isArray(assetIds) ? assetIds : []), [assetIds]);

    useEffect(() => {
        if (visible) {
            setValues(EMPTY);
            setError('');
            setBusy(false);
        }
    }, [visible]);

    const patch = next => setValues(prev => ({ ...prev, ...next }));

    const submit = async () => {
        if (busy || !ids.length) return;
        const body = { asset_ids: ids };
        ['status', 'environment', 'criticality', 'responsible_person', 'department', 'business_system']
            .forEach(key => {
                const value = String(values[key] || '').trim();
                if (value) body[key] = value;
            });
        const addTags = splitTags(values.add_tags);
        const removeTags = splitTags(values.remove_tags);
        if (addTags.length) body.add_tags = addTags;
        if (removeTags.length) body.remove_tags = removeTags;
        if (Object.keys(body).length === 1) {
            setError('请至少填写一项需要修改的内容');
            return;
        }
        setBusy(true);
        setError('');
        try {
            const result = await api.put('/assets/bulk', body);
            toastSuccess(`已更新 ${Number(result?.updated || ids.length)} 个资产`);
            onDone?.();
            onClose?.();
        } catch (submitError) {
            setError(errorMessage(submitError, '批量编辑失败'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <FluidDrawer
            visible={visible}
            title={t('assets.bulkEdit', null, '批量编辑')}
            width={620}
            onCancel={onClose}
            onOk={submit}
            confirmLoading={busy}
        >
            <span className={`asset-bulk-count ${typeClass('subtitle')}`}>将修改 {ids.length} 个资产；空白字段保持原值。</span>
            <div className="asset-library-form-grid asset-library-form-grid--bulk">
                <AssetChoice inForm clearable
                    value={values.status}
                    label={t('assets.status', null, '状态')}
                    options={STATUS_OPTIONS}
                    onChange={value => patch({ status: value || '' })}
                />
                <AssetChoice inForm clearable
                    value={values.environment}
                    label={t('assets.environment', null, '环境')}
                    options={ENVIRONMENT_OPTIONS}
                    onChange={value => patch({ environment: value || '' })}
                />
                <AssetChoice inForm clearable
                    value={values.criticality}
                    label={t('assets.criticality', null, '重要性')}
                    options={CRITICALITY_OPTIONS}
                    onChange={value => patch({ criticality: value || '' })}
                />
                <BulkTextInput
                    value={values.responsible_person}
                    label={t('assets.responsiblePerson', null, '负责人')}
                    onChange={value => patch({ responsible_person: value })}
                />
                <BulkTextInput
                    value={values.department}
                    label={t('assets.department', null, '部门')}
                    onChange={value => patch({ department: value })}
                />
                <BulkTextInput
                    value={values.business_system}
                    label={t('assets.businessSystem', null, '业务系统')}
                    onChange={value => patch({ business_system: value })}
                />
                <BulkTextInput
                    value={values.add_tags}
                    label="追加标签（逗号分隔）"
                    onChange={value => patch({ add_tags: value })}
                />
                <BulkTextInput
                    value={values.remove_tags}
                    label="移除标签（逗号分隔）"
                    onChange={value => patch({ remove_tags: value })}
                />
            </div>
            {error && <Banner status="error" contrast="high" size="compact" className="asset-library-form-error asset-bulk-error">
                <BannerTitle className={typeClass('subtitle')}>{error}</BannerTitle>
            </Banner>}
        </FluidDrawer>
    );
}
