import { Link, Navigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { SettingsTabs } from './SettingsTabs';
import { Lock, Server, Settings, Shield } from '../../components/icons';
import { Button } from '../../components/fluid/Button';
import { PageHeader } from '../../components/ui';
import { StatusPage } from '../../components/fluid/PageFeedback';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import BasicSection from './sections/BasicSection';
import ModelsSection from './sections/ModelsSection';
import ToolGuardSection from '../tool-guard';
import './page.css';

const retiredSections = new Set(['token-usage', 'update', 'audit', 'appearance', 'storage']);

const TOOL_GUARD_SECTION = 'tool-guard';

export default function SettingsPage() {
    const t = useT();
    const { hasPermission } = useAuth();
    const canReadGuard = hasPermission('config:read');
    const { mobile } = useOutletContext();
    const [params, setParams] = useSearchParams();

    const sections = [
        { key: 'basic', label: t('settings.nav.basic', null, '基础配置'), Icon: Settings, Component: BasicSection },
        { key: 'models', label: t('settings.nav.models', null, '模型与工具'), Icon: Server, Component: ModelsSection },
        ...(canReadGuard ? [{
            key: TOOL_GUARD_SECTION,
            label: t('nav.toolGuard', null, '调用拦截'),
            Icon: Shield, Component: ToolGuardSection
        }] : [])
    ];
    const requested = params.get('section');
    const activeKey = sections.some(({ key }) => key === requested) ? requested : 'basic';

    if (retiredSections.has(requested)) {
        const next = new URLSearchParams(params);
        next.set('section', 'basic');
        return <Navigate replace to={{ search: next.toString() }} />;
    }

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
            <PageHeader title={t('settings.title', null, '系统设置')} extra={
                hasPermission('rbac:read') && (
                    <Button asChild variant="secondary" leadingIcon={Lock}>
                        <Link to="/platform-rbac">{t('settings.accessPermissions', null, '访问权限')}</Link>
                    </Button>
                )
            } />
            <SettingsTabs mobile={mobile} activeKey={activeKey} onChange={change} sections={sections} />
        </div>
    );
}
