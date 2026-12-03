import { useLayoutEffect, useRef, useState } from 'react';
import { Tooltip } from './vendor/base/tooltip';

// Use the rendered label's width so short values stay quiet and resizing updates the tip.
export function OverflowText({ children, className, tooltipClassName, hoverable }) {
    const label = useRef(null);
    const [clipped, setClipped] = useState(false);
    useLayoutEffect(() => {
        const el = label.current;
        const measure = () => setClipped(el.scrollWidth > el.clientWidth);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [children]);
    return (
        <Tooltip content={children} className={tooltipClassName} hoverable={hoverable}
            forceOpen={clipped ? undefined : false}>
            <span ref={label} className={className}>{children}</span>
        </Tooltip>
    );
}
