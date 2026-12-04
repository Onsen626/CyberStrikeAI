import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { errorMessage } from '../../lib/http';
import { useT } from '../../lib/i18n';
import { Banner, BannerTitle } from './vendor/banner';
import './fluid-toast.css';

const eventName = 'csai:fluid-toast';
let nextId = 0;

function notify(status, content, duration) {
    const source = document.activeElement;
    window.dispatchEvent(new CustomEvent(eventName, {
        detail: { id: ++nextId, status, content, duration, source },
    }));
}

export function toastSuccess(content) { notify('success', content, 2000); }
export function toastWarning(content) { notify('warning', content, 3000); }
export function toastError(error, fallback = '操作失败') { notify('error', errorMessage(error, fallback), 4000); }

function ToastItem({ item, remove }) {
    const t = useT();
    const banner = useRef(null);
    const timer = useRef(null);
    const close = useCallback(() => {
        if (banner.current?.contains(document.activeElement) && item.source?.isConnected) {
            item.source.focus({ preventScroll: true });
        }
        remove(item.id);
    }, [item, remove]);
    const stop = useCallback(() => clearTimeout(timer.current), []);
    const start = useCallback(() => {
        stop();
        timer.current = setTimeout(close, item.duration);
    }, [close, item.duration, stop]);

    useLayoutEffect(() => { start(); return stop; }, [start, stop]);

    return (
        <div className="cs-toast-item" onMouseEnter={stop} onMouseLeave={start}>
            <Banner ref={banner} size="compact" status={item.status} role="alert" dismissible
                dismissLabel={t('common.close', null, '关闭')} onDismiss={close}>
                <BannerTitle>{item.content}</BannerTitle>
            </Banner>
        </div>
    );
}

export function FluidToastHost() {
    const [items, setItems] = useState([]);
    const [mount] = useState(() => document.createElement('div'));
    // A modal restricts keyboard and pointer access to its own subtree.
    const dialog = items.at(-1)?.source?.closest('[role="dialog"], [role="alertdialog"]');
    const container = !items.length ? null : dialog?.isConnected ? dialog : document.body;
    const remove = useCallback(id => setItems(current => current.filter(item => item.id !== id)), []);
    useLayoutEffect(() => {
        const receive = ({ detail }) => {
            setItems(current => [...current, detail]);
        };
        window.addEventListener(eventName, receive);
        return () => window.removeEventListener(eventName, receive);
    }, []);
    useLayoutEffect(() => {
        if (!container) return;
        container.appendChild(mount);
        // Move the same DOM node when a drawer closes, keeping each timer intact.
        const observer = container === document.body ? null : new MutationObserver(() => {
            if (!container.isConnected) {
                observer.disconnect();
                document.body.appendChild(mount);
            }
        });
        observer?.observe(document.body, { childList: true, subtree: true });
        return () => { observer?.disconnect(); mount.remove(); };
    }, [container, mount]);
    if (!container) return null;
    return createPortal(
        <div className="cs-fluid-scope"><div className="cs-toast-list">
            {items.map(item => <ToastItem key={item.id} item={item} remove={remove} />)}
        </div></div>, mount
    );
}
