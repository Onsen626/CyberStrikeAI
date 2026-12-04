import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
    Form, withField
} from '@douyinfe/semi-ui';
import { motion, useReducedMotion } from 'motion/react';
import { spring } from '../components/fluid/vendor/table/springs';
import { Tooltip } from '../components/fluid/vendor/base/tooltip';
import { Menu, PanelLeftOpen, Settings, KeyRound, Languages, LogOut, Moon, RefreshCw, Sun } from '../components/icons';
import { Button as FluidButton } from '../components/fluid/Button';
import { DropdownContent, DropdownLabel, DropdownMenu, DropdownSeparator, DropdownTrigger } from '../components/fluid/vendor/base/dropdown';
import { Breadcrumb, BreadcrumbItem,  BreadcrumbList, BreadcrumbPage } from '../components/fluid/vendor/base/breadcrumb';
import { MenuItem } from '../components/fluid/vendor/base/menu-item';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { useAuth } from '../lib/auth';
import { useI18n, LANGUAGES, useT } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import { NAV_TREE, findPage } from '../lib/nav';
import { api } from '../lib/http';
import { toastError, toastSuccess } from '../components/ui';
import { FormFields, FormInput, Input as FluidInput } from '../components/fluid/forms/TextFields';
import { FluidDrawer } from '../components/fluid/Drawer';
import { NotificationsBell } from './NotificationsBell';
import { DesktopNavigation } from '../components/fluid/nav/DesktopNavigation';

function useIsMobile() {
    const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches);
    useEffect(() => {
        const media = window.matchMedia('(max-width: 900px)');
        const onChange = event => setMobile(event.matches);
        media.addEventListener('change', onChange);
        return () => media.removeEventListener('change', onChange);
    }, []);
    return mobile;
}

function buildNavItems(tree, t, hasPermission, hasAnyPermission) {
    return tree
        .filter(item => (!item.anyPermission || hasAnyPermission(item.anyPermission)) && (!item.permission || hasPermission(item.permission)))
        .map(item => {
            const children = item.children
                ? item.children.filter(child => !child.permission || hasPermission(child.permission))
                : null;
            if (children && children.length === 0) return null;
            return {
                itemKey: item.id,
                text: t(item.i18n, null, item.fallback),
                icon: item.icon ? <item.icon aria-hidden="true" /> : undefined,
                items: children
                    ? children.map(child => ({ itemKey: child.id, text: t(child.i18n, null, child.fallback) }))
                    : undefined
            };
        })
        .filter(Boolean);
}

function ThemeMenu() {
    const { preference, setPreference } = useTheme();
    const t = useT();
    const options = [
        { key: 'system', label: t('theme.system', null, '跟随系统') },
        { key: 'light', label: t('theme.light', null, '浅色') },
        { key: 'dark', label: t('theme.dark', null, '暗色') }
    ];
    const current = Math.max(0, options.findIndex(option => option.key === preference));
    return (
        <DropdownMenu size="compact">
            <DropdownTrigger render={<FluidButton variant="ghost" size="icon-compact" aria-label={options[current].label}>
                {preference === 'dark' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
            </FluidButton>} />
            <DropdownContent align="end" checkedIndex={current} className="cs-shell-popover">
                {options.map((option, index) => (
                    <MenuItem key={option.key} index={index} label={option.label}
                        checked={index === current} onSelect={() => setPreference(option.key)} />
                ))}
            </DropdownContent>
        </DropdownMenu>
    );
}

function LanguageMenu() {
    const triggerRef = useRef(null);
    const { lang, ready, setLanguage, takeLanguageMenuFocus } = useI18n();
    useEffect(() => {
        if (ready && takeLanguageMenuFocus()) triggerRef.current?.focus({ preventScroll: true });
    }, [lang, ready, takeLanguageMenuFocus]);
    const current = Math.max(0, LANGUAGES.findIndex(item => item.id === lang));
    return (
        <DirectionProvider direction={lang === 'ar-SA' ? 'rtl' : 'ltr'}>
            <DropdownMenu size="compact">
                <DropdownTrigger ref={triggerRef} render={<FluidButton variant="ghost" size="icon-compact" aria-label={lang}>
                    <Languages aria-hidden="true" />
                </FluidButton>} />
                <DropdownContent align="end" checkedIndex={current} className="cs-shell-popover">
                    {LANGUAGES.map((item, index) => (
                        <MenuItem key={item.id} index={index} label={item.label}
                            checked={index === current}
                            onSelect={() => setLanguage(item.id, { returnToLanguageMenu: true })} />
                    ))}
                </DropdownContent>
            </DropdownMenu>
        </DirectionProvider>
    );
}

// Keep the mobile drawer's Semi label, validation and single-line field geometry.
const MobilePasswordInput = withField(function MobilePasswordControl({ value, onChange, validateStatus, ...props }) {
    return (
        <div style={{ padding: 1 }}>
            <FluidInput
                {...props}
                value={value ?? ''}
                onChange={event => onChange(event.currentTarget.value, event)}
                style={{ display: 'block', width: '100%', height: 30, boxSizing: 'border-box', fontSize: 14 }}
            />
        </div>
    );
}, { maintainCursor: true });

function UserMenu({ navigate, mobile }) {
    const { user, logout, refresh } = useAuth();
    const t = useT();
    const [passwordOpen, setPasswordOpen] = useState(false);
    const passwordFormId = useId();
    const userMenuId = useId();
    const initial = (user?.display_name || user?.username || 'A').slice(0, 1).toUpperCase();
    const PasswordFields = mobile ? Fragment : FormFields;
    const PasswordInput = mobile ? MobilePasswordInput : FormInput;
    const [formApi, setFormApi] = useState(null);
    const [saving, setSaving] = useState(false);

    const submitPassword = async values => {
        setSaving(true);
        try {
            await api.post('/auth/change-password', { oldPassword: values.oldPassword, newPassword: values.newPassword });
            toastSuccess(t('auth.passwordChanged', null, '密码已更新'));
            setPasswordOpen(false);
            formApi?.reset();
        } catch (error) {
            toastError(error, t('auth.changeFailed', null, '修改密码失败'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <DropdownMenu size="compact">
                <DropdownTrigger
                    id={userMenuId}
                    render={<FluidButton variant="ghost" size="compact" className="cs-user-trigger"
                        aria-label={t('auth.userMenu', null, '用户菜单')}>
                        <span className="cs-user-identity">
                            <span className="cs-user-avatar" role="img" aria-label={initial}>{initial}</span>
                            <span className="cs-user-name">{user?.display_name || user?.username || 'admin'}</span>
                        </span>
                    </FluidButton>}
                />
                <DropdownContent align="end" className="cs-shell-popover">
                    <DropdownLabel>{user?.display_name || user?.username || 'admin'}</DropdownLabel>
                    <MenuItem index={0} label={t('auth.changePassword', null, '修改密码')} icon={KeyRound}
                        onSelect={() => setPasswordOpen(true)} />
                    <MenuItem index={1} label={t('auth.refreshSession', null, '刷新会话权限')} icon={RefreshCw}
                        onSelect={() => refresh().then(() => toastSuccess(t('auth.sessionRefreshed', null, '会话已刷新'))).catch(error => toastError(error))} />
                    <DropdownSeparator />
                    <MenuItem index={2} label={t('auth.logout', null, '退出登录')} icon={LogOut}
                        onSelect={async () => { await logout(); navigate('/'); }} />
                </DropdownContent>
            </DropdownMenu>
            <FluidDrawer
                returnFocusId={userMenuId}
                title={t('auth.changePassword', null, '修改密码')}
                visible={passwordOpen}
                onCancel={() => setPasswordOpen(false)}
                className={mobile ? "cs-shell-drawer cs-mobile-account-drawer" : "cs-shell-drawer"}
                formId={passwordFormId}
                okText={t('common.save', null, '保存')}
                confirmLoading={saving}
                width={420}
            >
                <Form id={passwordFormId} onSubmit={submitPassword} getFormApi={setFormApi}>
                    <PasswordFields>
                        <PasswordInput field="oldPassword" autoComplete="current-password" label={t('auth.currentPassword', null, '当前密码')} type="password" rules={[{ required: true, message: t('auth.required', null, '必填') }]} />
                        <PasswordInput field="newPassword" autoComplete="new-password" label={t('auth.newPassword', null, '新密码')} type="password" rules={[{ required: true, min: 8, message: t('auth.passwordMin', null, '至少 8 位') }]} />
                        <PasswordInput field="confirmPassword" autoComplete="new-password" label={t('auth.confirmPassword', null, '确认新密码')} type="password" rules={[
                            { required: true, message: t('auth.required', null, '必填') },
                            { validator: (rule, value) => value === formApi?.getValue('newPassword'), message: t('auth.passwordMismatch', null, '两次输入不一致') }
                        ]} />
                    </PasswordFields>
                </Form>
            </FluidDrawer>
        </>
    );
}

export default function AppLayout() {
    const { hasPermission, hasAnyPermission } = useAuth();
    const desktopNavId = useId();
    const t = useT();
    const location = useLocation();
    const navigate = useNavigate();
    const mobile = useIsMobile();
    const [collapsed, setCollapsed] = useState(() => localStorage.getItem('csai-nav-collapsed') === '1');
    const [wordmarkReady, setWordmarkReady] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [openKeys, setOpenKeys] = useState([]);

    const segments = location.pathname.replace(/^\//, '').split('/');
    const pageId = segments[0];
    const page = findPage(pageId);
    const navItems = useMemo(() => buildNavItems(NAV_TREE, t, hasPermission, hasAnyPermission), [t, hasPermission, hasAnyPermission]);

    useEffect(() => {
        setDrawerOpen(false);
        if (page?.parent) setOpenKeys(keys => keys.includes(page.parent) ? keys : [...keys, page.parent]);
    }, [location.pathname, page?.parent]);

    useEffect(() => {
        document.title = `${page ? t(page.i18n, null, page.fallback) : '工作台'} · Penny`;
    }, [page, t]);

    const onSelect = ({ itemKey }) => {
        const search = location.search;
        const carry = ['chat', 'vulnerabilities', 'settings', 'deep-assessments'].includes(itemKey) && pageId === itemKey ? search : '';
        navigate(`/${itemKey}${carry}`);
    };

    const toggleCollapsed = () => {
        setCollapsed(current => {
            localStorage.setItem('csai-nav-collapsed', current ? '0' : '1');
            return !current;
        });
    };

    const reduceMotion = useReducedMotion();
    const settingsLabel = t('nav.settings', null, '系统设置');
    const compact = collapsed && !mobile;
    const CollapseIcon = compact ? PanelLeftOpen : Menu;
    const wordmark = (
        <img src="/static/penny-wordmark.png" width={1286} height={453}
            alt="" className="cs-brand-logo is-wordmark" onLoad={() => setWordmarkReady(true)} />
    );
    const navNode = (
        <div className={`cs-sidebar-inner ${compact ? 'is-compact' : ''}`}>
            <div className="cs-nav-heading">
                <FluidButton className="cs-brand" variant="ghost"
                    onClick={() => navigate('/')}
                    aria-label="Penny">
                    {mobile ? <span className="cs-mobile-brand-content">{wordmark}</span> :
                        <span className="cs-desktop-brand-content" data-wordmark-ready={wordmarkReady}>
                            <img src="/static/penny-mark.png" width={100} height={110}
                                alt="" className="cs-brand-logo is-mark" />
                            {wordmark}
                        </span>}
                </FluidButton>
                {!mobile && (
                    <FluidButton variant="ghost" size="icon-compact" className="cs-nav-collapse"
                        aria-label={t(compact ? 'nav.expand' : 'nav.collapse', null, compact ? '展开菜单' : '收起菜单')}
                        aria-expanded={!compact} aria-controls={desktopNavId} onClick={toggleCollapsed}>
                        <CollapseIcon aria-hidden="true" size={16} />
                    </FluidButton>
                )}
            </div>
            <DesktopNavigation id={mobile ? undefined : desktopNavId}
                {...{ navItems, compact, mobile, pageId, openKeys, setOpenKeys, onSelect, t }} />
        </div>
    );

    const title = page ? t(page.i18n, null, page.fallback) : 'Penny';
    const parentPage = page?.parent ? findPage(page.parent) : null;
    const parentTitle = parentPage ? t(parentPage.i18n, null, parentPage.fallback) : '';

    return (
        <div className={`cs-shell ${collapsed && !mobile ? 'is-collapsed' : ''}`}
            style={{ '--cs-theme-duration': `${spring.moderate.duration}s` }}>
            {!mobile && <aside className="cs-sider">{navNode}</aside>}
            {mobile && (
                <FluidDrawer
                    visible={drawerOpen}
                    onCancel={() => setDrawerOpen(false)}
                    preservePageFocus
                    closeOnEsc={false}
                    width={264}
                    title={t('nav.navigation', null, '导航')}
                    className="cs-mobile-nav"
                >
                    {navNode}
                </FluidDrawer>
            )}
            <div className="cs-main">
                <header className="cs-header">
                    <div className="cs-header-left">
                        {mobile && (
                            <FluidButton variant="ghost" size="icon" className="cs-mobile-nav-trigger"
                                onClick={() => setDrawerOpen(true)} aria-label={t('common.expandPanel', null, '展开面板')}>
                                <span className="cs-mobile-nav-glyph"><Menu size={16} aria-hidden="true" /></span>
                            </FluidButton>
                        )}
                        <div className="cs-fluid-scope">
                            <Breadcrumb className="cs-header-crumb" size="compact">
                                <BreadcrumbList>
                                    {parentTitle && <BreadcrumbItem>
                                        <BreadcrumbPage role={undefined} aria-disabled={undefined} aria-current={undefined}>
                                            {parentTitle}
                                        </BreadcrumbPage>
                                    </BreadcrumbItem>}
                                    <BreadcrumbItem><BreadcrumbPage>{title}</BreadcrumbPage></BreadcrumbItem>
                                </BreadcrumbList>
                            </Breadcrumb>
                        </div>
                    </div>
                    <div className="cs-header-actions">
                        <NotificationsBell navigate={navigate} />
                        <LanguageMenu />
                        <ThemeMenu />
                        {hasPermission('config:read') && (
                            <Tooltip content={settingsLabel} side="bottom">
                                <FluidButton variant="ghost" size="icon-compact" aria-label={settingsLabel}
                                    aria-current={pageId === 'settings' ? 'page' : undefined} onClick={() => onSelect({ itemKey: 'settings' })}>
                                    <Settings aria-hidden="true" />
                                </FluidButton>
                            </Tooltip>
                        )}
                        <UserMenu navigate={navigate} mobile={mobile} />
                    </div>
                </header>
                <motion.main key={pageId} initial={reduceMotion ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }} transition={spring.moderate} className={`cs-content ${pageId === 'chat' ? 'cs-content-workspace' : ''}`}
                    id="main-content" data-page-id={pageId}>
                    <Outlet context={{ navigate, pageId, mobile }} />
                </motion.main>
            </div>
        </div>
    );
}
