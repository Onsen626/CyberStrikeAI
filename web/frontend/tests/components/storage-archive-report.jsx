import '@douyinfe/semi-ui/react19-adapter';
import { createRoot } from 'react-dom/client';
import { I18nProvider, useI18n } from '../../src/lib/i18n';
import { ThemeProvider } from '../../src/lib/theme';
import { StorageArchiveReport } from '../../src/pages/settings/sections/StorageSection';
import '../../src/styles/app.css';

const kind = new URLSearchParams(location.search).get('kind');
const report = {
    dry_run: kind !== 'finished', duration_ms: 37,
    totals: { reclaimable_units: 12, reclaimable_bytes: 3072, removed_units: 8, freed_bytes: 2048, errors: 8, skipped_active: 2 },
    categories: kind === 'clear' ? [{ key: 'catalog', label: '书目', errors: [] }] : [
        { key: 'catalog', label: '书目', errors: ['书目一', '书目二', '书目三', '书目四'] },
        { key: 'maps', label: '地图', errors: ['图册一', '图册二', '图册三', '图册四'] },
        { key: 'notes', label: '笔记', errors: [] }
    ]
};
function Example() {
    const { ready } = useI18n();
    return ready && <StorageArchiveReport report={report} />;
}
createRoot(document.getElementById('root')).render(<ThemeProvider><I18nProvider><Example /></I18nProvider></ThemeProvider>);
