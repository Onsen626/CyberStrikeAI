import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { TooltipPortalContainer } from './vendor/base/tooltip';
import { DrawerPopupContainerContext } from './popup-portal-context';
import { X } from 'lucide-react';
import { Button } from './Button';
import { Dialog, DialogFooter, DialogHeader } from './vendor/dialog-shell';
import { spring } from './vendor/table/springs';
import { useT } from '../../lib/i18n';
import './drawer.css';

const tabbableSelector = 'a[href], button, input, select, textarea, iframe, [tabindex], [contenteditable="true"]';

// This mode retains document tab order, including the tab stop after the
// panel. A plain portal avoids the focus guards added by modal primitives.
function PageFocusDrawer({ id, className, width, children, mask, onMaskClick, onEscape, animate, placement, panelRef }) {
    const present = useIsPresent();
    const reducedMotion = useReducedMotion();
    const animated = animate && !reducedMotion;
    const hiddenOffset = placement === 'start' && document.documentElement.dir !== 'rtl' ? '-100%' : '100%';
    useEffect(() => {
        if (!present || !onEscape) return;
        const close = event => {
            if (event.key === 'Escape' && !event.defaultPrevented) {
                event.preventDefault();
                onEscape();
            }
        };
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [present, onEscape]);

    return (
        <>
            {mask && (
                <motion.div className="cs-fluid-drawer-backdrop" aria-hidden="true"
                    onClick={present ? onMaskClick : undefined}
                    initial={animated ? { opacity: 0 } : false}
                    animate={{ opacity: 1 }}
                    transition={spring.fast}
                    exit={animated ? { opacity: 0, transition: spring.moderate.exit } : undefined} />
            )}
            <motion.div ref={panelRef} className={className} style={{ inlineSize: width }}
                data-state={present ? 'open' : 'closed'} inert={!present}
                role="dialog" aria-labelledby={id} tabIndex={-1}
                initial={animated ? { x: hiddenOffset } : false}
                animate={{ x: 0 }}
                transition={spring.moderate}
                exit={animated ? { x: hiddenOffset, transition: spring.moderate.exit } : undefined}>
                {children}
            </motion.div>
        </>
    );
}

// Fluid drawer adapter. A non-modal panel can retain the page's tab order.
export function FluidDrawer({
    title, visible, onCancel, width = 560, footer, children, className = '',
    closeOnEsc = true, mask = true, maskClosable = true, onOk, formId,
    okText, cancelText, confirmLoading, returnFocusRef, closable = true, cancelButtonProps, okDisabled = false,
    preservePageFocus = false, animate = false, placement = 'right'
}) {
    const t = useT();
    const contentRef = useRef(null);
    const titleId = useId();
    const [tooltipHost, setTooltipHost] = useState(null);
    const previousFocus = useRef(null);
    const [pending, setPending] = useState(false);
    const loading = confirmLoading ?? pending;
    const confirmDisabled = loading || okDisabled;
    const modal = mask;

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

    const Title = preservePageFocus ? 'h2' : DialogPrimitive.Title;
    const titleProps = preservePageFocus ? { id: titleId } : {};
    const drawerClass = `cs-fluid-drawer ${placement === 'start' ? 'cs-fluid-drawer-start' : ''} ${className}`;
    const body = (
        <DrawerPopupContainerContext.Provider value={contentRef}>
            <div className="cs-fluid-scope" ref={setTooltipHost}>
                <TooltipPortalContainer value={tooltipHost}>
                    <DialogHeader className="cs-fluid-drawer-header">
                        <Title {...titleProps} className="cs-fluid-drawer-title">{title}</Title>
                        {onCancel && closable && (
                            <Button variant="ghost" size="icon-compact" onClick={cancel}
                                aria-label={t('common.close', null, '关闭')}>
                                <X aria-hidden="true" />
                            </Button>
                        )}
                    </DialogHeader>
                    <div className="cs-fluid-drawer-body">{children}</div>
                    {actions != null && <DialogFooter className="cs-fluid-drawer-footer">{actions}</DialogFooter>}
                </TooltipPortalContainer>
            </div>
        </DrawerPopupContainerContext.Provider>
    );

    if (preservePageFocus) {
        return createPortal(
            <AnimatePresence>
                {visible && (
                    <PageFocusDrawer key="drawer" panelRef={contentRef} id={titleId} className={drawerClass} width={width} placement={placement}
                        mask={mask} onMaskClick={maskClosable && !loading && onCancel ? cancel : undefined}
                        onEscape={closeOnEsc && onCancel ? cancel : undefined} animate={animate}>
                        {body}
                    </PageFocusDrawer>
                )}
            </AnimatePresence>,
            document.body
        );
    }

    return (
        <Dialog open={visible} modal={modal} onOpenChange={next => { if (!next) cancel(); }}>
            <DialogPrimitive.Portal>
                {modal && <DialogPrimitive.Overlay className="cs-fluid-drawer-backdrop" />}
                <DialogPrimitive.Content
                    ref={contentRef}
                    className={drawerClass}
                    style={{ inlineSize: width }}
                    aria-modal={modal || undefined}
                    aria-describedby={undefined}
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
                    onInteractOutside={event => { if (!mask || !maskClosable || loading || !onCancel) event.preventDefault(); }}
                    onOpenAutoFocus={event => {
                        previousFocus.current = document.activeElement;
                        if (!mask) return;
                        event.preventDefault();
                        contentRef.current?.focus({ preventScroll: true });
                    }}
                    onCloseAutoFocus={event => {
                        if (!mask) return;
                        const target = returnFocusRef?.current ?? previousFocus.current;
                        if (target?.isConnected && typeof target.focus === 'function') {
                            event.preventDefault();
                            target.focus({ preventScroll: true });
                        }
                    }}
                >
                    {body}
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </Dialog>
    );
}
