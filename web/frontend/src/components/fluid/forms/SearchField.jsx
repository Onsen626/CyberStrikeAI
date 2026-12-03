import { useCallback, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { Button } from '../Button';
import { Input } from './TextFields';
import './search-field.css';

// Consumers own filtering, paging and request timing.
export function SearchField({ width, onClear, clearLabel, ref, ...props }) {
    const input = useRef(null);
    const inputRef = useCallback(node => {
        input.current = node;
        if (typeof ref === 'function') return ref(node);
        else if (ref) ref.current = node;
    }, [ref]);
    const showClear = Boolean(props.value && onClear && clearLabel && !props.disabled && !props.readOnly);
    return <span className={showClear ? 'cs-record-search cs-record-search-clearable' : 'cs-record-search'} style={{ width }}>
        <Input ref={inputRef} {...props} />
        <Search size={16} aria-hidden="true" />
        {showClear && <Button type="button" variant="ghost" size="icon-compact" className="cs-record-search-clear"
            aria-label={clearLabel} onClick={() => {
                onClear();
                input.current?.focus({ preventScroll: true });
            }}><X aria-hidden="true" /></Button>}
    </span>;
}
