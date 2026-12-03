import { LoaderCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import './refresh-button.css';

// These read-only refresh controls stay keyboard-operable while a read is pending.
export function RefreshButton({ busy, disabled, className = '', variant = 'secondary', appearance, iconLabel, title, onClick, children }) {
    const Icon = busy ? LoaderCircle : RefreshCw;
    return <Button variant={variant} className={`cs-refresh-button ${className}`}
        data-refresh-appearance={appearance} disabled={disabled} aria-busy={busy || undefined}
        size={iconLabel ? 'icon' : undefined} aria-label={iconLabel} title={title} leadingIcon={iconLabel ? undefined : Icon} onClick={onClick}>
        {iconLabel ? <Icon aria-hidden="true" /> : children}
    </Button>;
}
