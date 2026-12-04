import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import zhCN from '@douyinfe/semi-ui/lib/es/locale/source/zh_CN';
import enUS from '@douyinfe/semi-ui/lib/es/locale/source/en_US';
import ruRU from '@douyinfe/semi-ui/lib/es/locale/source/ru_RU';
import ar from '@douyinfe/semi-ui/lib/es/locale/source/ar';
import { useI18n } from '../../lib/i18n';
import { Button } from './Button';
import { Select, SelectTrigger, SelectContent, SelectItem } from './vendor/base/select';
import './fluid-pagination.css';

const locales = { 'zh-CN': zhCN, 'en-US': enUS, 'ru-RU': ruRU, 'ar-SA': ar };
const sequence = (start, length) => Array.from({ length }, (_, index) => start + index);
function visiblePages(page, pages) {
    if (pages <= 7) return sequence(1, pages);
    if (page < 4) return [1, 2, 3, 4, pages - 1, pages];
    if (page === 4) return [1, 2, 3, 4, 5, pages];
    if (page >= pages - 3) return [1, ...sequence(pages - 4, 5)];
    return [1, page - 1, page, page + 1, pages];
}

// Five visible rows plus one spare at each end, independent of the server total.
const rowHeight = 32;
const visibleRows = 5;
function MorePages({ first, last, onChange, label }) {
    const [open, setOpen] = useState(false);
    const [top, setTop] = useState(0);
    const [active, setActive] = useState(first);
    const viewport = useRef(null);
    const id = useId();
    const count = Math.min(last - first + 1, 1000000); // Same accessible range as Semi's rest list.
    const end = first + count - 1;
    const start = Math.max(0, top - 1);
    const rows = sequence(first + start, Math.min(count - start, visibleRows + 2));
    const choose = (value, keyboard = false) => { setOpen(false); onChange(value, keyboard); };
    function handleKey(event) {
        const next = { ArrowDown: active + 1, ArrowUp: active - 1, Home: first,
            End: end, PageDown: active + visibleRows, PageUp: active - visibleRows }[event.key];
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            choose(active, true);
        } else if (next !== undefined) {
            event.preventDefault();
            const value = Math.max(first, Math.min(next, end));
            const y = (value - first) * rowHeight;
            const el = viewport.current;
            if (y < el.scrollTop) el.scrollTop = y;
            if (y + rowHeight > el.scrollTop + el.clientHeight) el.scrollTop = y + rowHeight - el.clientHeight;
            setTop(Math.floor(el.scrollTop / rowHeight));
            setActive(value);
        }
    }
    return <Popover.Root open={open} onOpenChange={value => {
        if (value) { setTop(0); setActive(first); }
        setOpen(value);
    }}>
        <Popover.Trigger openOnHover render={<Button size="compact" variant="ghost" aria-label={label} />}>…</Popover.Trigger>
        <Popover.Portal><Popover.Positioner sideOffset={4} className="cs-pager-position">
            <Popover.Popup aria-label={label} initialFocus={type => type === 'keyboard' ? viewport.current : false}>
                <div role="listbox" aria-label={label} tabIndex={0} ref={viewport} className="cs-pager-list"
                    aria-activedescendant={rows.includes(active) ? id + '-' + active : undefined}
                    onKeyDown={handleKey} onScroll={event => {
                        const offset = Math.floor(event.currentTarget.scrollTop / rowHeight);
                        setTop(offset);
                        setActive(value => Math.max(first + offset, Math.min(value, first + offset + visibleRows - 1, end)));
                    }}>
                    <div style={{ height: count * rowHeight, position: 'relative' }}>
                        {rows.map(n => <div key={n} id={id + '-' + n} role="option" aria-selected={active === n}
                            aria-posinset={n - first + 1} aria-setsize={count}
                            style={{ top: (n - first) * rowHeight, height: rowHeight }}
                            onPointerMove={() => setActive(n)} onClick={() => choose(n)}>{n}</div>)}
                    </div>
                </div>
            </Popover.Popup>
        </Popover.Positioner></Popover.Portal>
    </Popover.Root>;
}

// For a page that manages its own reset, pass preserveFirstRecord={false}.
export function FluidPagination({ currentPage = 1, pageSize = 10, total = 0,
    onPageChange, onPageSizeChange, preserveFirstRecord = true, pageSizeOpts = [10, 20, 50, 100],
    showSizeChanger, showQuickJumper, showTotal, showRange }) {
    const { lang, t } = useI18n();
    const messages = locales[lang] || zhCN;
    const locale = messages.Pagination;
    const [jump, setJump] = useState('');
    const activeButton = useRef(null);
    const focusPage = useRef(null);
    useLayoutEffect(() => {
        if (focusPage.current === currentPage) activeButton.current?.focus();
        focusPage.current = null;
    }, [currentPage]);
    const pages = Math.ceil(total / pageSize);
    const visible = visiblePages(currentPage, pages);
    const sizes = pageSizeOpts.includes(pageSize) ? pageSizeOpts : [...pageSizeOpts, pageSize].sort((a, b) => a - b);
    const change = (n, keyboard = false) => {
        if (n === currentPage || n < 1 || n > pages) return;
        focusPage.current = keyboard ? n : null;
        onPageChange?.(n);
    };
    const submit = () => {
        if (jump.trim() && Number.isInteger(Number(jump))) change(Math.min(pages, Math.max(1, Number(jump))));
        setJump('');
    };
    const Previous = lang === 'ar-SA' ? ChevronRight : ChevronLeft;
    const Next = lang === 'ar-SA' ? ChevronLeft : ChevronRight;
    const range = showRange && total > 0
        ? messages.Table.pageText
            .replace('${currentStart}', Math.min((currentPage - 1) * pageSize + 1, total))
            .replace('${currentEnd}', Math.min(currentPage * pageSize, total))
            .replace('${total}', total)
        : null;
    return <div className={range ? 'cs-fluid-scope cs-pager-with-range' : 'cs-fluid-scope'}>
    {range && <span className="cs-pager-range" aria-live="polite">{range}</span>}
    <div className="cs-pager">
        {showTotal && <span>{locale.total.replace('${total}', pages)}</span>}
        <Button size="icon-compact" variant="ghost" aria-label={t('pagination.previous', null, '上一页')} disabled={currentPage <= 1}
            onClick={() => change(currentPage - 1)}><Previous /></Button>
        {visible.flatMap((n, index) => {
            const prev = visible[index - 1];
            return [
                prev && n > prev + 1 ? <MorePages key={prev + ':' + n} first={prev + 1} last={n - 1}
                    label={t('pagination.morePages', null, '更多页码')} onChange={change} /> : null,
                <Button key={n} ref={n === currentPage ? activeButton : undefined} size="compact" variant={n === currentPage ? 'secondary' : 'ghost'}
                    aria-current={n === currentPage ? 'page' : undefined} aria-label={t('pagination.page', { page: n }, '第 ' + n + ' 页')}
                    onClick={() => change(n)}>{n}</Button>
            ];
        })}
        <Button size="icon-compact" variant="ghost" aria-label={t('pagination.next', null, '下一页')} disabled={currentPage >= pages}
            onClick={() => change(currentPage + 1)}><Next /></Button>
        {showSizeChanger && <Select size="compact" value={String(pageSize)} onValueChange={value => {
            const size = Number(value);
            // Base UI clears the old item when a custom size disappears from the options.
            if (!sizes.includes(size) || size <= 0 || size === pageSize) return;
            onPageSizeChange?.(size);
            const anchor = Math.floor((currentPage - 1) * pageSize / size) + 1;
            if (preserveFirstRecord && anchor !== currentPage) onPageChange?.(anchor);
        }}>
            <SelectTrigger aria-label={t('pagination.pageSize', null, '选择每页条数')} />
            <SelectContent>{sizes.map((size, index) => <SelectItem key={size} index={index} value={String(size)}>
                {locale.pageSize.replace('${pageSize}', size)}</SelectItem>)}</SelectContent>
        </Select>}
        {showQuickJumper && <label className="cs-pager-jump">{locale.jumpTo}
            <input type="number" step="1" inputMode="numeric" value={jump} disabled={pages === 1}
                onChange={event => setJump(event.target.value)} onBlur={submit}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); submit(); } }} />
            {locale.page}</label>}
    </div></div>;
}
