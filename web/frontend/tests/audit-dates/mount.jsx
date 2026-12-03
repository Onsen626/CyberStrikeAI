import '@douyinfe/semi-ui/react19-adapter';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { I18nProvider } from '../../src/lib/i18n';
import { AuthProvider } from '../../src/lib/auth';
import AuditSection from '../../src/pages/settings/sections/AuditSection';
import '../../src/styles/app.css';
import '../../src/pages/settings/page.css';

createRoot(document.querySelector('main')).render(
    <I18nProvider><AuthProvider><AuditSection /></AuthProvider></I18nProvider>
);
