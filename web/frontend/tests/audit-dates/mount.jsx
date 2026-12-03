import '@douyinfe/semi-ui/react19-adapter';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { ConfigProvider } from '@douyinfe/semi-ui';
import zhCN from '@douyinfe/semi-ui/lib/es/locale/source/zh_CN';
import enUS from '@douyinfe/semi-ui/lib/es/locale/source/en_US';
import ruRU from '@douyinfe/semi-ui/lib/es/locale/source/ru_RU';
import arSA from '@douyinfe/semi-ui/lib/es/locale/source/ar';
import { I18nProvider, useI18n } from '../../src/lib/i18n';
import { AuthProvider } from '../../src/lib/auth';
import AuditSection from '../../src/pages/settings/sections/AuditSection';
import '../../src/styles/app.css';
import '../../src/pages/settings/page.css';

const locales = { 'zh-CN': zhCN, 'en-US': enUS, 'ru-RU': ruRU, 'ar-SA': arSA };
function AuditExample() {
    const { lang } = useI18n();
    return <ConfigProvider locale={locales[lang]} direction={lang === 'ar-SA' ? 'rtl' : 'ltr'}>
        <AuthProvider><AuditSection /></AuthProvider>
    </ConfigProvider>;
}
createRoot(document.querySelector('main')).render(<I18nProvider><AuditExample /></I18nProvider>);
