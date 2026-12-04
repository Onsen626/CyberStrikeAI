import { useId } from 'react';
import { useT } from '../../lib/i18n';
import { Skeleton } from './vendor/skeleton';
import { typeClass } from './vendor/type-scale';
import './page-feedback.css';

export function Loading() {
    const t = useT();
    return (
        <div className="cs-page-loading" role="status" aria-label={t('common.loading', null, '加载中…')}>
            <div className="cs-fluid-scope">
                <Skeleton className="cs-page-loading-indicator" aria-hidden="true" />
            </div>
        </div>
    );
}

export function StatusPage({ code, title, description }) {
    const titleId = useId();
    return (
        <div className="cs-fluid-scope">
            <section className="cs-page-loading cs-page-status" aria-labelledby={titleId}>
                <h2 className={typeClass('display')}>{code}</h2>
                <strong id={titleId} className={typeClass('subtitle')}>{title}</strong>
                {description && <span className={typeClass('caption')}>{description}</span>}
            </section>
        </div>
    );
}
