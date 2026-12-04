// Preserve component regressions for removed destinations without adding a product route.
import '@douyinfe/semi-ui/react19-adapter';
import { StrictMode } from 'react';
import { ConfigProvider } from '@douyinfe/semi-ui';
import zhCN from '@douyinfe/semi-ui/lib/es/locale/source/zh_CN';
import enUS from '@douyinfe/semi-ui/lib/es/locale/source/en_US';
import ruRU from '@douyinfe/semi-ui/lib/es/locale/source/ru_RU';
import arSA from '@douyinfe/semi-ui/lib/es/locale/source/ar';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import AppLayout from '../../src/layout/AppLayout';
import { AuthProvider, useAuth } from '../../src/lib/auth';
import { I18nProvider, useI18n } from '../../src/lib/i18n';
import { ThemeProvider } from '../../src/lib/theme';
import { FluidConfirmationProvider } from '../../src/components/fluid/Confirmation';
import { FluidToastHost } from '../../src/components/fluid/FluidToast';
import { PageHeader } from '../../src/components/ui';
import Appearance from '../../src/pages/settings/sections/AppearanceSection';
import Audit from '../../src/pages/settings/sections/AuditSection';
import Storage from '../../src/pages/settings/sections/StorageSection';
import Update from '../../src/pages/settings/sections/UpdateSection';
import TokenUsage from '../../src/pages/settings/sections/TokenUsageSection';
import '../../src/styles/app.css';
import '../../src/styles/fonts.css';
import '../../src/pages/settings/page.css';

const locales = { 'zh-CN': zhCN, 'en-US': enUS, 'ru-RU': ruRU, 'ar-SA': arSA };
const key = new URLSearchParams(location.search).get('section');
const Section = { appearance: Appearance, audit: Audit, storage: Storage, update: Update, 'token-usage': TokenUsage }[key];

function Fixture() {
    const { checking, authenticated } = useAuth();
    const { lang, t } = useI18n();
    if (checking || !authenticated) return null;
    return <ConfigProvider locale={locales[lang]} direction={lang === 'ar-SA' ? 'rtl' : 'ltr'}>
        <MemoryRouter initialEntries={['/settings']}>
            <Routes><Route element={<AppLayout />}>
                <Route path="/settings" element={
                    <FluidConfirmationProvider>
                        <div className="settings-page">
                            <PageHeader title={t('settings.title')} />
                            <div role="tabpanel" tabIndex={0} className="retired-section-panel"><Section /></div>
                        </div>
                    </FluidConfirmationProvider>
                } />
            </Route></Routes>
        </MemoryRouter>
    </ConfigProvider>;
}

createRoot(document.getElementById('root')).render(<StrictMode><MotionConfig reducedMotion="user"><ThemeProvider>
    <I18nProvider><AuthProvider><Fixture /><FluidToastHost /></AuthProvider></I18nProvider>
</ThemeProvider></MotionConfig></StrictMode>);
