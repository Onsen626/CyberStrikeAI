import '@douyinfe/semi-ui/react19-adapter';
import { createRoot } from 'react-dom/client';
import SettingsPanel from '../../src/pages/projects/settings-panel';
import { FluidConfirmationProvider } from '../../src/components/fluid/Confirmation';
import { FluidToastHost } from '../../src/components/fluid/FluidToast';
import { I18nProvider, useI18n } from '../../src/lib/i18n';
import '../../src/styles/app.css';
import '../../src/pages/projects/page.css';

const options = new URLSearchParams(location.search);
const project = { id: 'library-notes', name: '图书馆读书笔记', status: options.get('status') };
window.projectEvents = [];
function Example() {
    const { ready } = useI18n();
    if (!ready) return null;
    return <FluidConfirmationProvider>
        <SettingsPanel project={project} canWrite={options.has('write')} canDelete={options.has('delete')}
            onChanged={(...args) => window.projectEvents.push(['changed', ...args])}
            onDeleted={(...args) => window.projectEvents.push(['deleted', ...args])} />
        <FluidToastHost />
    </FluidConfirmationProvider>;
}
createRoot(document.getElementById('root')).render(<I18nProvider><Example /></I18nProvider>);
