import { createContext, useContext, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from './Button';
import { Dialog, DialogHeader, DialogFooter } from './vendor/dialog-shell';
import { useT } from '../../lib/i18n';
import './confirmation.css';

const ConfirmContext = createContext(null);

function ConfirmationDialog({ request, close }) {
    const t = useT();
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(null);
    const cancelButton = useRef(null);
    // The document catalog keeps cancellation available and lets a failed action retry silently.
    const catalog = request.mode === 'document-catalog';
    const dismissible = catalog || request.dismissible;
    const locked = pending && !dismissible;
    const confirm = async event => {
        if (pending) return;
        setPending(true);
        setError(null);
        try {
            await request.onOk?.(event);
            close();
        } catch (failure) {
            if (!catalog) setError(failure?.message || t('common.loadFailed', null, '操作失败'));
        } finally {
            setPending(false);
        }
    };

    return (
        <Dialog open onOpenChange={next => { if (!next && !locked) close(); }}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="cs-fluid-confirm-backdrop" />
                <DialogPrimitive.Content className="cs-fluid-confirm"
                    onEscapeKeyDown={event => { if (locked) event.preventDefault(); }}
                    onInteractOutside={event => { if (locked) event.preventDefault(); }}
                    onOpenAutoFocus={event => {
                        if (!request.dismissible || !cancelButton.current) return;
                        event.preventDefault();
                        cancelButton.current.focus({ preventScroll: true });
                    }}
                    onCloseAutoFocus={event => {
                        if (!request.trigger?.isConnected) return;
                        event.preventDefault();
                        request.trigger.focus({ preventScroll: true });
                    }}
                    {...(!request.content && { 'aria-describedby': undefined })}>
                    <DialogHeader className={dismissible ? 'cs-fluid-confirm-header cs-fluid-confirm-dismissible-header' : 'cs-fluid-confirm-header'}>
                        <DialogPrimitive.Title className="cs-fluid-confirm-title">{request.title}</DialogPrimitive.Title>
                        {dismissible && <Button variant="ghost" size="icon-compact"
                            aria-label={t('common.close', null, '关闭')} onClick={close}><X aria-hidden="true" /></Button>}
                    </DialogHeader>
                    {request.content && <DialogPrimitive.Description asChild>
                        <div className="cs-fluid-confirm-description">{request.content}</div>
                    </DialogPrimitive.Description>}
                    {error && <p className="cs-fluid-confirm-error" role="alert">{error}</p>}
                    <DialogFooter className="cs-fluid-confirm-footer">
                        <Button ref={cancelButton} variant="ghost" disabled={locked} onClick={close}>
                            {request.cancelText || t('common.cancel', null, '取消')}
                        </Button>
                        <Button variant={request.danger === false ? 'primary' : 'destructive'}
                            loading={pending} disabled={pending} onClick={confirm}>
                            {request.okText || t('common.ok', null, '确定')}
                        </Button>
                    </DialogFooter>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </Dialog>
    );
}

// Opt-in for record-management confirmations. Operation-specific confirmations keep their existing UI.
export function FluidConfirmationProvider({ children }) {
    const [request, setRequest] = useState(null);
    const nextKey = useRef(0);
    const open = options => {
        const next = { ...options, trigger: document.activeElement, key: ++nextKey.current };
        setRequest(current => current || next);
    };
    return (
        <ConfirmContext.Provider value={open}>
            {children}
            {request && <ConfirmationDialog key={request.key} request={request}
                close={() => setRequest(current => current === request ? null : current)} />}
        </ConfirmContext.Provider>
    );
}

export function useFluidConfirmation() {
    return useContext(ConfirmContext);
}
