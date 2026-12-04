import { useState } from 'react';
import { FluidHoverHighlight } from '../vendor/table/fluid-hover-highlight';
import { NAV_SECTIONS } from '../../../lib/nav';
import { Button } from '../Button';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '../vendor/base/accordion';
import { DropdownContent, DropdownMenu, DropdownTrigger } from '../vendor/base/dropdown';
import { MenuItem } from '../vendor/base/menu-item';
import { Tooltip } from '../vendor/base/tooltip';
import './DesktopNavigation.css';

// The old phone menu activates rows with Enter; Space keeps its native scroll action.
function keepSpaceScroll(event) {
    if (event.key === ' ') event.preventBaseUIHandler();
}

function activatePageOnEnter(event) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    event.currentTarget.click();
}

function NavLabel({ item, compact, mobile }) {
    return <span className="dn-label">
        {mobile && item.icon ? <span className="dn-label-icon">{item.icon}</span> : item.icon}
        {!compact && (mobile ? <span className="dn-label-text">{item.text}</span> : item.text)}
    </span>;
}

function PageButton({ item, pageId, onSelect, compact, mobile, child }) {
    const button = <Button variant="ghost" className={mobile && child ? "dn-row dn-child-row" : "dn-row"} aria-label={item.text}
        {...(mobile && { render: <div role="button" tabIndex={0} />, type: null, onKeyDown: activatePageOnEnter })}
        aria-current={pageId === item.itemKey ? 'page' : undefined} onClick={() => onSelect({ itemKey: item.itemKey })}>
        <NavLabel {...{ item, compact, mobile }} />
    </Button>;
    return compact ? <Tooltip content={item.text} side="right">{button}</Tooltip> : button;
}

function ExpandedGroup({ item, pageId, onSelect, openKeys, setOpenKeys, mobile }) {
    return <Accordion className={mobile ? "dn-group" : undefined} value={openKeys.includes(item.itemKey) ? item.itemKey : ''}
        onValueChange={value => setOpenKeys(keys => value ? [...new Set([...keys, value])] : keys.filter(k => k !== item.itemKey))}>
        <AccordionItem value={item.itemKey} index={0} highlight="trigger">
            <AccordionTrigger className={mobile ? "dn-row dn-group-trigger" : "dn-row"} aria-label={item.text}
                {...(mobile && { render: <div />, nativeButton: false, onKeyDown: keepSpaceScroll, onKeyUp: keepSpaceScroll })}
                data-selected-child={mobile && item.items.some(child => child.itemKey === pageId) || undefined}>
                <NavLabel {...{ item, mobile }} />
            </AccordionTrigger>
            <AccordionContent className={mobile ? "dn-child-list" : undefined}>{item.items.map(child => <PageButton key={child.itemKey}
                item={child} child {...{ pageId, onSelect, mobile }} />)}</AccordionContent>
        </AccordionItem>
    </Accordion>;
}

function RailGroup({ item, pageId, onSelect }) {
    const selected = item.items.findIndex(child => child.itemKey === pageId);
    return <DropdownMenu>
        <DropdownTrigger openOnHover delay={100} closeDelay={150} render={<Button variant="ghost"
            size="icon" className="dn-row" data-current-group={selected >= 0 || undefined}
            aria-label={item.text}>{item.icon}</Button>} />
        <DropdownContent side="right" align="center" collisionPadding={8} sideOffset={8}
            checkedIndex={selected < 0 ? undefined : selected} className="cs-shell-popover dn-popup">
            {item.items.map((child, index) => <MenuItem key={child.itemKey} index={index} label={child.text}
                aria-current={index === selected ? 'page' : undefined} onSelect={() => onSelect({ itemKey: child.itemKey })} />)}
        </DropdownContent>
    </DropdownMenu>;
}

// Consume the shell's permission-filtered items, current route and disclosure state.
export function DesktopNavigation({ id, navItems, compact, mobile = false, pageId, openKeys, setOpenKeys, onSelect, t }) {
    const [rect, setRect] = useState(null);
    const clearHover = () => setRect(null);
    function trackHover(event) {
        const surface = event.currentTarget;
        const row = event.target.closest('.dn-row');
        if (event.pointerType === 'touch' || !row || !surface.contains(row)) return clearHover();
        const box = row.getBoundingClientRect(), origin = surface.getBoundingClientRect();
        const top = box.top - origin.top + surface.scrollTop, left = box.left - origin.left;
        setRect(last => last?.top === top && last.left === left && last.width === box.width && last.height === box.height ?
            last : { top, left, width: box.width, height: box.height });
    }
    return <nav id={id} className={`cs-nav-scroll dn-navigation${mobile ? ' dn-mobile' : ''}`} aria-label={t('nav.navigation', null, '导航')}
        onPointerMove={trackHover} onPointerLeave={clearHover} onScroll={clearHover} onClickCapture={clearHover} onKeyDownCapture={clearHover}>
        <FluidHoverHighlight rect={rect} session={0} className="dn-highlight" />
        {NAV_SECTIONS.map(section => {
            const items = navItems.filter(item => section.pages.includes(item.itemKey));
            if (!items.length) return null;
            const label = t(section.i18n, null, section.fallback);
            return <section key={section.id} aria-label={label} className="cs-nav-section">
                {!compact && <div className="cs-nav-section-label">{label}</div>}
                <div className="dn-items"><div className="cs-fluid-scope">
                    {items.map(item => {
                        const props = { item, pageId, onSelect, mobile };
                        if (!item.items) return <PageButton key={item.itemKey} {...props} compact={compact} />;
                        if (compact) return <RailGroup key={item.itemKey} {...props} />;
                        return <ExpandedGroup key={item.itemKey} {...props} {...{ openKeys, setOpenKeys }} />;
                    })}
                </div></div>
            </section>;
        })}
    </nav>;
}
