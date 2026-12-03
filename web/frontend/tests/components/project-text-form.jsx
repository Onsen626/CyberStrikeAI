import '@douyinfe/semi-ui/react19-adapter';
import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import { I18nProvider, useI18n } from '../../src/lib/i18n';
import ProjectFormModal from '../../src/pages/projects/project-form';
import '../../src/styles/app.css';

function Example() {
    const { ready } = useI18n();
    const [visible, setVisible] = useState(false);
    if (!ready) return null;
    return <>
        <button onClick={() => setVisible(true)}>图书项目资料</button>
        <ProjectFormModal visible={visible} project={window.libraryBook} onCancel={() => setVisible(false)} />
    </>;
}
createRoot(document.getElementById('root')).render(<I18nProvider><Example /></I18nProvider>);
