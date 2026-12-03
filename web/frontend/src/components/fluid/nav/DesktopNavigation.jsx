import { useState } from 'react';
import { FluidHoverHighlight } from '../vendor/table/fluid-hover-highlight';
import { NAV_SECTIONS } from '../../../lib/nav';
import { Button } from '../Button';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '../vendor/base/accordion';
import { DropdownContent, DropdownMenu, DropdownTrigger } from '../vendor/base/dropdown';
import { MenuItem } from '../vendor/base/menu-item';
import { Tooltip } from '../vendor/base/tooltip';
import './DesktopNavigation.css';

function PageButton({ item, pageId, onSelect, compact }) {
    const button = <Button variant="ghost" className="dn-row" aria-label={item.text}
        aria-current={pageId === item.itemKey ? 'page' : undefined} onClick={() => onSelect({ itemKey: item.itemKey })}>
        <span className="dn-label">{item.icon}{!compact && item.text}</span>
    </Button>;
    return compact ? <Tooltip content={item.text} side="right">{button}</Tooltip> : button;
}

function ExpandedGroup({ item, pageId, onSelect, openKeys, setOpenKeys }) {
    return <Accordion value={openKeys.includes(item.itemKey) ? item.itemKey : ''}
        onValueChange={value => setOpenKeys(keys => value ? [...new Set([...keys, value])] : keys.filter(k => k !== item.itemKey))}>
        <AccordionItem value={item.itemKey} index={0} highlight="trigger">
            <AccordionTrigger className="dn-row" aria-label={item.text}>
                <span className="dn-label">{item.icon}{item.text}</span>
            </AccordionTrigger>
            <AccordionContent>{item.items.map(child => <PageButton key={child.itemKey}
                item={child} {...{ pageId, onSelect }} />)}</AccordionContent>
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
export function DesktopNavigation({ id, navItems, compact, pageId, openKeys, setOpenKeys, onSelect, t }) {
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
    return <nav id={id} className="cs-nav-scroll dn-navigation" aria-label={t('nav.navigation', null, '导航')}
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
                        const props = { item, pageId, onSelect };
                        if (!item.items) return <PageButton key={item.itemKey} {...props} compact={compact} />;
                        if (compact) return <RailGroup key={item.itemKey} {...props} />;
                        return <ExpandedGroup key={item.itemKey} {...props} {...{ openKeys, setOpenKeys }} />;
                    })}
                </div></div>
            </section>;
        })}
    </nav>;
}
