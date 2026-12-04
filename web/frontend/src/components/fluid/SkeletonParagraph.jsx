import { useT } from '../../lib/i18n';
import { Skeleton } from './vendor/skeleton';
import './skeleton-paragraph.css';

export function SkeletonParagraph({ rows = 4, className = '' }) {
    const t = useT();
    return (
        <div className={`cs-skeleton-paragraph ${className}`} role="status"
            aria-label={t('common.loading', null, '加载中…')}>
            {Array.from({ length: rows }, (_, index) => <Skeleton key={index} aria-hidden="true" />)}
        </div>
    );
}
