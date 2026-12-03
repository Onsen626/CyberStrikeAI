import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';
import './compact-pagination.css';

export function CompactPagination({ label, currentPage, pageCount, onPageChange }) {
    return (
        <nav className="cs-compact-pagination" aria-label={label}>
            <Button variant="ghost" size="icon-compact" aria-label="Previous"
                disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}>
                <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="cs-compact-pagination-count" role="status">{currentPage}/{pageCount}</span>
            <Button variant="ghost" size="icon-compact" aria-label="Next"
                disabled={currentPage >= pageCount} onClick={() => onPageChange(currentPage + 1)}>
                <ChevronRight aria-hidden="true" />
            </Button>
        </nav>
    );
}
