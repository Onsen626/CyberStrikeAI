import { LoaderCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import './refresh-button.css';

// These read-only refresh controls stay keyboard-operable while a read is pending.
export function RefreshButton({ busy, disabled, className = '', variant = 'secondary', appearance, onClick, children }) {
    return <Button variant={variant} className={`cs-refresh-button ${className}`}
        data-refresh-appearance={appearance} disabled={disabled} aria-busy={busy || undefined} leadingIcon={busy ? LoaderCircle : RefreshCw} onClick={onClick}>
        {children}
    </Button>;
}
