import { useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { TooltipPortalContainer } from './vendor/base/tooltip';
import { X } from 'lucide-react';
import { Button } from './Button';
import { Dialog, DialogFooter, DialogHeader } from './vendor/dialog-shell';
import { useT } from '../../lib/i18n';
import './drawer.css';

const tabbableSelector = 'a[href], button, input, select, textarea, iframe, [tabindex], [contenteditable="true"]';

// Fluid drawer adapter. Mobile navigation can retain the page's existing focus order.
export function FluidDrawer({
    title, visible, onCancel, width = 560, footer, children, className = '',
    closeOnEsc = true, mask = true, maskClosable = true, onOk, formId,
    okText, cancelText, confirmLoading, returnFocusId, closable = true, cancelButtonProps, okDisabled = false, preservePageFocus = false
}) {
    const t = useT();
    const contentRef = useRef(null);
    const [tooltipHost, setTooltipHost] = useState(null);
    const previousFocus = useRef(null);
    const [pending, setPending] = useState(false);
    const loading = confirmLoading ?? pending;
    const confirmDisabled = loading || okDisabled;
    const modal = mask && !preservePageFocus;

    const cancel = () => onCancel?.();
    const handleOk = event => {
        if (confirmDisabled) return;
        const result = onOk?.(event);
        if (confirmLoading === undefined && typeof result?.then === 'function') {
            setPending(true);
            const finish = () => setPending(false);
            Promise.resolve(result).then(finish, finish);
        }
    };

    const actions = footer === undefined && (onOk || formId) ? (
        <>
            {onCancel && <Button variant="ghost" disabled={cancelButtonProps?.disabled} onClick={cancel}>{cancelText || t('common.cancel', null, '取消')}</Button>}
            <Button
                variant="primary"
                loading={loading}
                disabled={confirmDisabled}
                form={formId}
                type={formId ? 'submit' : 'button'}
                onClick={formId ? undefined : handleOk}
            >
                {okText || t('common.ok', null, '确定')}
            </Button>
        </>
    ) : footer;

    return (
        <Dialog open={visible} modal={modal} onOpenChange={next => { if (!next) cancel(); }}>
            <DialogPrimitive.Portal>
                {modal && <DialogPrimitive.Overlay className="cs-fluid-drawer-backdrop" />}
                {mask && preservePageFocus && visible && (
                    <div className="cs-fluid-drawer-backdrop" aria-hidden="true"
                        onClick={maskClosable && !loading && onCancel ? cancel : undefined} />
                )}
                <DialogPrimitive.Content
                    ref={contentRef}
                    className={`cs-fluid-drawer ${className}`}
                    style={{ inlineSize: width }}
                    aria-modal={modal || undefined}
                    aria-describedby={undefined}
                    onKeyDownCapture={preservePageFocus ? event => {
                        // Radix loops at the tab stops even in non-modal mode. Let the browser
                        // keep its normal page order without cancelling the native Tab action.
                        if (event.key === 'Tab') event.stopPropagation();
                    } : undefined}
                    onKeyDown={event => {
                        // The existing drawer starts on the panel itself; Shift+Tab starts at its last control.
                        if (!modal || event.key !== 'Tab' || !event.shiftKey || event.target !== event.currentTarget) return;
                        const controls = [...event.currentTarget.querySelectorAll(tabbableSelector)]
                            .filter(node => node.tabIndex >= 0 && !node.matches(':disabled') && node.getClientRects().length);
                        if (controls.length) {
                            event.preventDefault();
                            controls.at(-1).focus();
                        }
                    }}
                    onEscapeKeyDown={event => { if (!closeOnEsc || !onCancel) event.preventDefault(); }}
                    onInteractOutside={event => { if (preservePageFocus || !mask || !maskClosable || loading || !onCancel) event.preventDefault(); }}
                    onOpenAutoFocus={event => {
                        if (preservePageFocus) { event.preventDefault(); return; }
                        previousFocus.current = document.activeElement;
                        if (!mask) return;
                        event.preventDefault();
                        contentRef.current?.focus({ preventScroll: true });
                    }}
                    onCloseAutoFocus={event => {
                        if (preservePageFocus) { event.preventDefault(); return; }
                        if (!mask) return;
                        const target = (returnFocusId && document.getElementById(returnFocusId)) || previousFocus.current;
                        if (target?.isConnected && typeof target.focus === 'function') {
                            event.preventDefault();
                            target.focus({ preventScroll: true });
                        }
                    }}
                >
                    <div className="cs-fluid-scope" ref={setTooltipHost}>
                        <TooltipPortalContainer value={tooltipHost}>
                            <DialogHeader className="cs-fluid-drawer-header">
                                <DialogPrimitive.Title className="cs-fluid-drawer-title">{title}</DialogPrimitive.Title>
                                {onCancel && closable && (
                                    <Button variant="ghost" size="icon-compact" leadingIcon={X} onClick={cancel}
                                        aria-label={t('common.close', null, '关闭')} />
                                )}
                            </DialogHeader>
                            <div className="cs-fluid-drawer-body">{children}</div>
                            {actions != null && <DialogFooter className="cs-fluid-drawer-footer">{actions}</DialogFooter>}
                        </TooltipPortalContainer>
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </Dialog>
    );
}
