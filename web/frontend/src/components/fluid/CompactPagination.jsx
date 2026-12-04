import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useT } from '../../lib/i18n';
import { Button } from './Button';
import './compact-pagination.css';

export function CompactPagination({ label, currentPage, pageCount, onPageChange }) {
    const t = useT();
    return (
        <nav className="cs-compact-pagination" aria-label={label}>
            <Button variant="ghost" size="icon-compact" aria-label={t('pagination.previous', null, '上一页')}
                disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}>
                <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="cs-compact-pagination-count" role="status">{currentPage}/{pageCount}</span>
            <Button variant="ghost" size="icon-compact" aria-label={t('pagination.next', null, '下一页')}
                disabled={currentPage >= pageCount} onClick={() => onPageChange(currentPage + 1)}>
                <ChevronRight aria-hidden="true" />
            </Button>
        </nav>
    );
}
