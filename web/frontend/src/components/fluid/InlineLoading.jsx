import { useId } from 'react';
import { useT } from '../../lib/i18n';
import './controls.css';
import './inline-loading.css';

export function InlineLoading({ className = '' }) {
    const gradient = useId();
    const labelId = useId();
    const t = useT();
    return (
        <div className={`cs-inline-loading ${className}`} role="status" aria-labelledby={labelId}>
            <span id={labelId} className="cs-inline-loading-label">{t('common.loading', null, '加载中…')}</span>
            <svg viewBox="0 0 36 36" aria-hidden="true" focusable="false">
                <defs>
                    <linearGradient id={gradient} x1="0%" y1="100%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="currentColor" stopOpacity="0" />
                        <stop offset="40%" stopColor="currentColor" stopOpacity=".5" />
                        <stop offset="100%" stopColor="currentColor" />
                    </linearGradient>
                </defs>
                <path d="M34 18A16 16 0 0 0 3.6 11" fill="none" stroke={`url(#${gradient})`}
                    strokeWidth="4" strokeLinecap="round" />
            </svg>
        </div>
    );
}
