/** 批量绑定项目：PUT /assets/project-binding，支持解绑（project_id 置空）。 */
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CompactSwitch } from '../../../components/fluid/forms/CompactSwitch';
import { Select } from '@douyinfe/semi-ui';
import { Banner, BannerTitle } from '../../../components/fluid/vendor/banner';
import { typeClass } from '../../../components/fluid/vendor/type-scale';
import { api, errorMessage } from '../../../lib/http';
import { useT } from '../../../lib/i18n';
import { FluidDrawer } from '../../../components/fluid/Drawer';
import { toastSuccess } from '../../../components/ui';

const caption = typeClass('caption');

export default function AssetProjectModal({ visible, projects, assetIds, onClose, onDone }) {
    const t = useT();
    const [projectId, setProjectId] = useState('');
    const [unbind, setUnbind] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const projectField = useRef(null);
    const toggleLabelId = useId();
    const getPopupContainer = () => projectField.current?.closest('.cs-fluid-drawer') || document.body;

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
                <div ref={projectField} style={{ width: '100%' }}>
                    <Select
                        value={projectId || undefined}
                        optionList={projectOptions}
                        getPopupContainer={getPopupContainer}
                        filter
                        showClear
                        disabled={unbind}
                        placeholder={t('assets.chooseProject', null, '请选择项目')}
                        onChange={value => setProjectId(value || '')}
                        style={{ width: '100%' }}
                    />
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
