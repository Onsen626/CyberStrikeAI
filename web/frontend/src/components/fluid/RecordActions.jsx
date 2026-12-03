import { useT } from '../../lib/i18n';
import './record-actions.css';

export function RecordActions({ children }) {
    const t = useT();
    return <span role="group" aria-label={t('common.actions', null, '操作')} className="cs-record-actions">{children}</span>;
}
