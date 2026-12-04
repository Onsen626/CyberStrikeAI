import { useLayoutEffect, useRef, useState } from 'react';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { Tabs } from '@base-ui/react/tabs';
import { ChevronLeft, ChevronRight } from '../../components/icons';
import { DropdownContent, DropdownMenu, DropdownTrigger } from '../../components/fluid/vendor/base/dropdown';
import { MenuItem } from '../../components/fluid/vendor/base/menu-item';
import { useI18n } from '../../lib/i18n';

function scrollToTab(rail, tab, behavior = 'instant') {
    if (!rail || !tab) return;
    const bounds = rail.getBoundingClientRect();
    const rect = tab.getBoundingClientRect();
    const left = rect.left < bounds.left ? rect.left - bounds.left : Math.max(0, rect.right - bounds.right);
    if (Math.abs(left) > 0.5) rail.scrollBy({ left, behavior });
}

function OverflowMenu({ edge, items, activeKey, onSelect, onStep }) {
    const { t, lang } = useI18n();
    const start = edge === 'start';
    const Chevron = start ? ChevronLeft : ChevronRight;
    const label = start ? t('rbac.pagination.previous', null, '上一页') : t('rbac.pagination.next', null, '下一页');
    return <DirectionProvider direction={lang === 'ar-SA' ? 'rtl' : 'ltr'}>
        <DropdownMenu disabled={!items.length}>
            <DropdownTrigger
                className="settings-tab-overflow"
                data-overflow-edge={edge}
                aria-label={label}
                disabled={!items.length}
                openOnHover
                delay={100}
                closeDelay={150}
                onMouseDown={event => event.preventBaseUIHandler()}
                onKeyDown={event => {
                    const { key } = event;
                    const expanded = event.currentTarget.getAttribute('aria-expanded') === 'true';
                    if (key === 'Enter' || key === ' ') {
                        event.preventDefault();
                        event.preventBaseUIHandler();
                        // The original trigger reveals two hidden tabs on keyboard activation.
                        onStep(2);
                    } else if (!expanded && (key === 'ArrowDown' || key === 'ArrowUp')) {
                        event.preventBaseUIHandler();
                    }
                }}
                onClick={event => {
                    event.preventBaseUIHandler();
                    onStep(1);
                }}
            >
                <Chevron size={16} aria-hidden="true" />
            </DropdownTrigger>
            <DropdownContent align={edge} sideOffset={4} className="cs-shell-popover settings-tab-overflow-menu">
                {items.map(({ key, label }, index) => <MenuItem key={key} index={index} label={label}
                    aria-current={key === activeKey ? 'page' : undefined} onSelect={() => onSelect(key)} />)}
            </DropdownContent>
        </DropdownMenu>
    </DirectionProvider>;
}

export function SettingsTabs({ mobile, activeKey, onChange, sections }) {
    const [visited, setVisited] = useState(() => new Set([activeKey]));
    const rail = useRef(null);
    const previousKey = useRef(null);
    const [limits, setLimits] = useState([0, sections.length]);
    const { lang } = useI18n();

    useLayoutEffect(() => {
        setVisited(keys => keys.has(activeKey) ? keys : new Set(keys).add(activeKey));
        if (mobile) {
            scrollToTab(rail.current, rail.current.querySelector('[aria-selected="true"]'),
                previousKey.current && previousKey.current !== activeKey ? 'smooth' : 'instant');
        }
        previousKey.current = activeKey;
    }, [activeKey, mobile, lang]);

    useLayoutEffect(() => {
        const viewport = rail.current;
        if (!mobile || !viewport) return;
        const measure = () => {
            const bounds = viewport.getBoundingClientRect();
            // Match the original overflow list's visibility cutoff.
            const visible = Array.from(viewport.children, tab => {
                const rect = tab.getBoundingClientRect();
                const overlap = Math.min(bounds.right, rect.right) - Math.max(bounds.left, rect.left);
                return overlap >= rect.width * 0.75;
            });
            const start = visible.indexOf(true);
            if (start < 0) return;
            const end = visible.lastIndexOf(true) + 1;
            setLimits(old => old[0] === start && old[1] === end ? old : [start, end]);
        };
        const observer = new ResizeObserver(measure);
        observer.observe(viewport);
        Array.from(viewport.children).forEach(tab => observer.observe(tab));
        viewport.addEventListener('scroll', measure);
        measure();
        return () => {
            observer.disconnect();
            viewport.removeEventListener('scroll', measure);
        };
    }, [mobile, sections.length]);

    const [start, end] = limits;
    const shown = key => key === activeKey || visited.has(key);
    const selectFromMenu = key => {
        if (key !== activeKey) onChange(key);
        else scrollToTab(rail.current, rail.current.children[sections.findIndex(section => section.key === key)]);
    };
    const reveal = index => scrollToTab(rail.current, rail.current.children[index], 'smooth');

    return <Tabs.Root orientation={mobile ? 'horizontal' : 'vertical'} value={activeKey}
        onValueChange={onChange} className="settings-tabs">
        {/* The original strip uses Left/Right for previous/next in DOM order, including RTL.
            Only the key mapping is fixed; the strip, labels and dropdowns still follow RTL. */}
        <DirectionProvider direction="ltr">
            <Tabs.List className="settings-tab-list" activateOnFocus={false} aria-orientation={mobile ? 'horizontal' : 'vertical'}>
                {mobile && <OverflowMenu key="start" edge="start" items={sections.slice(0, start)}
                    activeKey={activeKey} onSelect={selectFromMenu} onStep={steps => reveal(Math.max(0, start - steps))} />}
                <div key="rail" ref={rail} className="settings-tab-rail">
                    {sections.map(({ key, label }) => <Tabs.Tab key={key} value={key}
                        tabIndex={key === activeKey ? 0 : -1} className="settings-tab">{label}</Tabs.Tab>)}
                </div>
                {mobile && <OverflowMenu key="end" edge="end" items={sections.slice(end)}
                    activeKey={activeKey} onSelect={selectFromMenu} onStep={steps => reveal(Math.min(sections.length - 1, end + steps - 1))} />}
            </Tabs.List>
        </DirectionProvider>
        <div className="settings-tab-content">
            {sections.map(({ key, Component }) => <Tabs.Panel key={key} value={key} keepMounted className="settings-tab-panel">
                {shown(key) && <Component />}
            </Tabs.Panel>)}
        </div>
    </Tabs.Root>;
}
