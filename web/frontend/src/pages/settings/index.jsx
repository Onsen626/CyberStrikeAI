/**
 * 系统设置：Tabs 分区，每个分区自己取数、自己处理错误，互不影响。
 * 深链接 #/settings?section=token-usage（与旧页面一致）。
 */
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { SettingsTabs } from './SettingsTabs';
import { PageHeader } from '../../components/ui';
import { StatusPage } from '../../components/fluid/PageFeedback';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import BasicSection from './sections/BasicSection';
import ModelsSection from './sections/ModelsSection';
import TokenUsageSection from './sections/TokenUsageSection';
import StorageSection from './sections/StorageSection';
import UpdateSection from './sections/UpdateSection';
import AuditSection from './sections/AuditSection';
import AppearanceSection from './sections/AppearanceSection';
import ToolGuardSection from '../tool-guard';
import './page.css';

const TOOL_GUARD_SECTION = 'tool-guard';

export default function SettingsPage() {
    const t = useT();
    const { hasPermission } = useAuth();
    const canReadGuard = hasPermission('config:read');
    const { mobile } = useOutletContext();
    const [params, setParams] = useSearchParams();

    const sections = [
        { key: 'basic', label: t('settings.nav.basic', null, '基础配置'), Component: BasicSection },
        { key: 'models', label: t('settings.nav.models', null, '模型与工具'), Component: ModelsSection },
        { key: 'token-usage', label: t('settings.nav.tokenUsage', null, 'Token 用量'), Component: TokenUsageSection },
        { key: 'storage', label: t('settings.nav.storage', null, '存储清理'), Component: StorageSection },
        { key: 'update', label: t('settings.nav.update', null, '更新状态'), Component: UpdateSection },
        { key: 'audit', label: t('settings.nav.audit', null, '审计日志'), Component: AuditSection },
        { key: 'appearance', label: t('settings.nav.appearance', null, '外观'), Component: AppearanceSection },
        ...(canReadGuard ? [{
            key: TOOL_GUARD_SECTION,
            label: t('nav.toolGuard', null, '调用拦截'),
            Component: ToolGuardSection
        }] : [])
    ];
    const requested = params.get('section');
    const activeKey = sections.some(({ key }) => key === requested) ? requested : 'basic';

    if (requested === TOOL_GUARD_SECTION && !canReadGuard) {
        return <StatusPage code="403" title={t('common.forbidden', null, '当前账号没有访问该页面的权限')} />;
    }

    const change = key => {
        const next = new URLSearchParams(params);
        next.set('section', key);
        setParams(next, { replace: true });
    };

    return (
        <div className="settings-page">
            <PageHeader
                title={t('settings.title', null, '系统设置')}
                description={t('settings.pageDesc', null, '配置、模型探测、Token 用量、存储清理、审计日志与界面偏好；每个分区独立加载，单区失败不影响其他分区。')}
            />
            <SettingsTabs mobile={mobile} activeKey={activeKey} onChange={change} sections={sections} />
        </div>
    );
}
