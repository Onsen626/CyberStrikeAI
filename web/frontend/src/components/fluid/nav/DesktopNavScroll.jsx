import { useState } from 'react';
import { FluidHoverHighlight } from '../vendor/table/fluid-hover-highlight';
import './desktop-nav.css';

// Semi owns menu selection, keyboard input, and portaled submenus.
// The scroll surface only paints the visible row beneath the mouse.
export function DesktopNavScroll({ children, className, id }) {
    const [rect, setRect] = useState(null);
    const [session, setSession] = useState(0);
    function track(event) {
        if (event.pointerType === 'touch') return;
        const surface = event.currentTarget;
        const row = event.target.closest('[role="menuitem"]');
        // React pointer events can bubble from a submenu outside this surface.
        if (!row || !surface.contains(row)) return setRect(null);
        const box = row.getBoundingClientRect();
        const origin = surface.getBoundingClientRect();
        const top = box.top - origin.top + surface.scrollTop;
        const left = box.left - origin.left + surface.scrollLeft;
        setRect(prev => prev?.top === top && prev.left === left && prev.width === box.width &&
            prev.height === box.height ? prev : { top, left, width: box.width, height: box.height });
    }
    const clear = () => setRect(null);
    return (
        <div id={id} className={className + ' cs-desktop-nav'} onPointerMove={track}
            onPointerEnter={() => setSession(value => value + 1)} onPointerLeave={clear}
            onScroll={clear} onClickCapture={clear} onKeyDownCapture={clear}>
            <FluidHoverHighlight rect={rect} session={session} className="cs-desktop-nav-fill" />
            {children}
        </div>
    );
}
