/** 批量绑定项目：PUT /assets/project-binding，支持解绑（project_id 置空）。 */
import { useEffect, useId, useMemo, useState } from 'react';
import { CompactSwitch } from '../../../components/fluid/forms/CompactSwitch';
import {
    Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList
} from '../../../components/fluid/vendor/base/combobox';
import { Banner, BannerTitle } from '../../../components/fluid/vendor/banner';
import { typeClass } from '../../../components/fluid/vendor/type-scale';
import { api, errorMessage } from '../../../lib/http';
import { useT } from '../../../lib/i18n';
import { FluidDrawer } from '../../../components/fluid/Drawer';
import { toastSuccess } from '../../../components/ui';

const caption = typeClass('caption');

function openProjectMenuOnEnter(event) {
    const input = event.currentTarget;
    if (event.key !== 'Enter' || input.getAttribute('aria-expanded') !== 'false' ||
        event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    // Use the combobox's existing open button; Base UI still handles Enter when the list is open.
    const trigger = input.parentElement?.querySelector('button[aria-haspopup="listbox"]');
    if (!trigger || trigger.disabled) return;
    event.preventDefault();
    trigger.click();
}

export default function AssetProjectModal({ visible, projects, assetIds, onClose, onDone }) {
    const t = useT();
    const [projectId, setProjectId] = useState('');
    const [unbind, setUnbind] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const toggleLabelId = useId();
    const chooser = t('assets.chooseProject', null, '请选择项目');

    const ids = useMemo(() => (Array.isArray(assetIds) ? assetIds : []), [assetIds]);
    const projectOptions = useMemo(
        () => (projects || []).map(project => ({ value: project.id, label: project.name || project.id })),
        [projects]
    );

    useEffect(() => {
        if (visible) {
            setProjectId('');
            setUnbind(false);
            setError('');
            setBusy(false);
        }
    }, [visible]);

    const submit = async () => {
        if (busy || !ids.length) return;
        if (!unbind && !projectId) {
            setError(t('assets.selectProjectRequired', null, '请选择要绑定的项目'));
            return;
        }
        setBusy(true);
        setError('');
        try {
            await api.put('/assets/project-binding', {
                asset_ids: ids,
                project_id: unbind ? '' : projectId
            });
            toastSuccess(t('assets.bindProjectDone', { count: ids.length }, `已更新 ${ids.length} 个资产`));
            onDone?.();
            onClose?.();
        } catch (submitError) {
            setError(errorMessage(submitError, t('assets.bindProjectFailed', null, '绑定项目失败')));
        } finally {
            setBusy(false);
        }
    };

    return (
        <FluidDrawer
            visible={visible}
            title={t('assets.bindProjectTitle', null, '绑定项目')}
            width={520}
            onCancel={onClose}
            onOk={submit}
            okText={unbind ? t('assets.unbindProject', null, '解除绑定') : t('assets.confirmBinding', null, '确认绑定')}
            confirmLoading={busy}
        >
            <div className="asset-library-project-form">
                <span className={`${typeClass('subtitle')} asset-library-project-muted`}>
                    {t('assets.bindProjectCount', { count: ids.length }, `将更新 ${ids.length} 个资产`)}
                </span>
                <div style={{ width: '100%' }}>
                    <Combobox items={projectOptions} value={projectId} disabled={unbind} onValueChange={value => setProjectId(value || '')}>
                        <ComboboxInput className="w-full min-w-0" placeholder={chooser} aria-label={chooser} clearable
                            clearLabel={t('assets.clearSelection', null, '清除选择')} openLabel={t('common.expandPanel')}
                            onKeyDown={openProjectMenuOnEnter} />
                        <ComboboxContent className="asset-filter-menu">
                            <ComboboxEmpty>{t('common.noData', null, '暂无数据')}</ComboboxEmpty>
                            <ComboboxList>{item => <ComboboxItem key={item.value} value={item.value}>{item.label}</ComboboxItem>}</ComboboxList>
                        </ComboboxContent>
                    </Combobox>
                </div>
                <div className="asset-library-project-toggle">
                    <CompactSwitch checked={unbind} onCheckedChange={setUnbind} labelledBy={toggleLabelId} />
                    <span id={toggleLabelId} className={caption}>{t('assets.unbindProject', null, '解除项目绑定')}</span>
                </div>
                <span className={`${caption} asset-library-project-muted`}>{t('assets.bindProjectHint', null, '所选资产将统一更新为该项目归属。')}</span>
            </div>
            {error && (
                <Banner status="error" contrast="high" role="alert" className="asset-library-form-error">
                    <BannerTitle>{error}</BannerTitle>
                </Banner>
            )}
        </FluidDrawer>
    );
}
