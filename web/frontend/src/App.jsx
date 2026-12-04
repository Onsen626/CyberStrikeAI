import { Suspense, useMemo } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Loading, StatusPage } from './components/fluid/PageFeedback';
import AppLayout from './layout/AppLayout';
import LoginPage from './layout/LoginPage';
import { useAuth } from './lib/auth';
import { useT } from './lib/i18n';
import { findPage, firstNavigationPage } from './lib/nav';
import { FluidConfirmationProvider } from './components/fluid/Confirmation';
import { PAGES } from './pages/registry';

function PageHost() {
    const { pageId } = useParams();
    const { hasPermission, hasAnyPermission } = useAuth();
    const t = useT();
    const page = findPage(pageId);
    const Component = pageId ? PAGES[pageId] : null;

    const allowed = useMemo(() => {
        if (!page) return true;
        if (page.anyPermission) return hasAnyPermission(page.anyPermission);
        if (page.permission) return hasPermission(page.permission);
        const parent = page.parent ? findPage(page.parent) : null;
        if (parent?.anyPermission) return hasAnyPermission(parent.anyPermission);
        return true;
    }, [page, hasPermission, hasAnyPermission]);

    if (!page) {
        return <StatusPage code="404" title={t('common.pageNotFound', null, '页面不存在')} />;
    }
    if (!Component) {
        return <StatusPage code="404" title={page.fallback} description={t('common.pagePending', null, '页面尚未注册')} />;
    }
    if (!allowed) {
        return <StatusPage code="403" title={t('common.forbidden', null, '当前账号没有访问该页面的权限')} />;
    }
    return (
        <Suspense fallback={<Loading />}>
            <FluidConfirmationProvider key={pageId}>
                <Component />
            </FluidConfirmationProvider>
        </Suspense>
    );
}

export default function App() {
    const t = useT();
    const { authenticated, checking, hasPermission, hasAnyPermission } = useAuth();
    if (checking) return <Loading />;
    if (!authenticated) return <LoginPage />;
    const home = firstNavigationPage(hasPermission, hasAnyPermission);
    const landing = home ? <Navigate to={`/${home}`} replace /> :
        <StatusPage code="403" title={t('common.forbidden', null, '当前账号没有访问该页面的权限')} />;
    return (
        <Routes>
            <Route element={<AppLayout />}>
                <Route path="/" element={landing} />
                <Route path="/system-update" element={<Navigate to="/settings?section=update" replace />} />
                <Route path="/tool-guard" element={<Navigate to="/settings?section=tool-guard" replace />} />
                <Route path="/:pageId" element={<PageHost />} />
                <Route path="*" element={landing} />
            </Route>
        </Routes>
    );
}
