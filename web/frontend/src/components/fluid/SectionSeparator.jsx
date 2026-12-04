import { FieldSeparator } from './vendor/field';
import './section-separator.css';

export function SectionSeparator({ decorative = false, compact = false } = {}) {
    return (
        <FieldSeparator
            className="cs-fluid-scope cs-fluid-section-separator"
            role={decorative ? undefined : 'separator'}
            aria-hidden={decorative || undefined}
            data-compact={compact || undefined}
        />
    );
}
