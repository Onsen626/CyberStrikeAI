import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Tooltip } from './vendor/base/tooltip';

// Use the rendered label's width so short values stay quiet and resizing updates the tip.
export function OverflowText({ children, className, tooltipClassName, hoverable, focusableWhenClipped = false }) {
    const label = useRef(null);
    const tooltipId = useId();
    const [clipped, setClipped] = useState(false);
    const [open, setOpen] = useState(false);
    useLayoutEffect(() => {
        const el = label.current;
        const measure = () => setClipped(el.scrollWidth > el.clientWidth);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [children]);
    // The bubble can remain mounted while closing; only the open one describes the label.
    const described = clipped && open;
    return (
        <Tooltip content={<span id={tooltipId} role="tooltip" aria-hidden={!described || undefined}>{children}</span>}
            className={tooltipClassName} hoverable={hoverable}
            forceOpen={clipped ? undefined : false} onOpenChange={setOpen}>
            <span ref={label} className={className} aria-describedby={described ? tooltipId : undefined}
                tabIndex={focusableWhenClipped && clipped ? 0 : undefined}>{children}</span>
        </Tooltip>
    );
}
