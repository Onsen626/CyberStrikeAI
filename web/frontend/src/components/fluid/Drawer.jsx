import { useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from './Button';
import { Dialog, DialogFooter, DialogHeader } from './vendor/dialog-shell';
import { useT } from '../../lib/i18n';
import './drawer.css';

// Opt-in desktop adapter. Callers needing unverified legacy props still use ui.jsx's Drawer.
export function FluidDrawer({
    title, visible, onCancel, width = 560, footer, children, className = '',
    closeOnEsc = true, mask = true, maskClosable = true, onOk, formId,
    okText, cancelText, confirmLoading, returnFocusId
}) {
    const t = useT();
    const contentRef = useRef(null);
    const previousFocus = useRef(null);
    const [pending, setPending] = useState(false);
    const loading = confirmLoading ?? pending;

    const cancel = () => onCancel?.();
    const handleOk = event => {
        if (loading) return;
        const result = onOk?.(event);
        if (confirmLoading === undefined && typeof result?.then === 'function') {
            setPending(true);
            const finish = () => setPending(false);
            Promise.resolve(result).then(finish, finish);
        }
    };

    const actions = footer === undefined && (onOk || formId) ? (
        <>
            {onCancel && <Button variant="ghost" onClick={cancel}>{cancelText || t('common.cancel', null, '取消')}</Button>}
            <Button
                variant="primary"
                loading={loading}
                disabled={loading}
                form={formId}
                type={formId ? 'submit' : 'button'}
                onClick={formId ? undefined : handleOk}
            >
                {okText || t('common.ok', null, '确定')}
            </Button>
        </>
    ) : footer;

    return (
        <Dialog open={visible} modal={mask} onOpenChange={next => { if (!next) cancel(); }}>
            <DialogPrimitive.Portal>
                {mask && <DialogPrimitive.Overlay className="cs-fluid-drawer-backdrop" />}
                <DialogPrimitive.Content
                    ref={contentRef}
                    className={`cs-fluid-drawer ${className}`}
                    style={{ inlineSize: width }}
                    aria-modal={mask || undefined}
                    aria-describedby={undefined}
                    onEscapeKeyDown={event => { if (!closeOnEsc || !onCancel) event.preventDefault(); }}
                    onInteractOutside={event => { if (!mask || !maskClosable || loading || !onCancel) event.preventDefault(); }}
                    onOpenAutoFocus={event => {
                        previousFocus.current = document.activeElement;
                        if (!mask) return;
                        event.preventDefault();
                        contentRef.current?.focus({ preventScroll: true });
                    }}
                    onCloseAutoFocus={event => {
                        if (!mask) return;
                        const target = (returnFocusId && document.getElementById(returnFocusId)) || previousFocus.current;
                        if (target?.isConnected && typeof target.focus === 'function') {
                            event.preventDefault();
                            target.focus({ preventScroll: true });
                        }
                    }}
                >
                    <div className="cs-fluid-scope">
                        <DialogHeader className="cs-fluid-drawer-header">
                            <DialogPrimitive.Title className="cs-fluid-drawer-title">{title}</DialogPrimitive.Title>
                            {onCancel && (
                                <Button variant="ghost" size="icon-compact" leadingIcon={X} onClick={cancel}
                                    aria-label={t('common.close', null, '关闭')} />
                            )}
                        </DialogHeader>
                        <div className="cs-fluid-drawer-body">{children}</div>
                        {actions != null && <DialogFooter className="cs-fluid-drawer-footer">{actions}</DialogFooter>}
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </Dialog>
    );
}
