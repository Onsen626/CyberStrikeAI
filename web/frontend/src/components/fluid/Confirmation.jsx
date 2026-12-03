import { createContext, useContext, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Button } from './Button';
import { Dialog, DialogHeader, DialogFooter } from './vendor/dialog-shell';
import { useT } from '../../lib/i18n';
import './confirmation.css';

const ConfirmContext = createContext(null);

// Opt-in for record-management confirmations. Operation-specific confirmations keep their existing UI.
export function FluidConfirmationProvider({ children }) {
    const t = useT();
    const [request, setRequest] = useState(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(null);
    const close = () => {
        setError(null);
        setRequest(null);
    };
    const open = options => {
        if (request) return;
        setRequest({ ...options, trigger: document.activeElement });
    };
    const confirm = async event => {
        if (pending || !request) return;
        setPending(true);
        setError(null);
        try {
            await request.onOk?.(event);
            close();
        } catch (failure) {
            setError(failure?.message || t('common.loadFailed', null, '操作失败'));
        } finally {
            setPending(false);
        }
    };
    return (
        <ConfirmContext.Provider value={open}>
            {children}
            {request && (
                <Dialog open onOpenChange={next => { if (!next && !pending) close(); }}>
                    <DialogPrimitive.Portal>
                        <DialogPrimitive.Overlay className="cs-fluid-confirm-backdrop" />
                        <DialogPrimitive.Content className="cs-fluid-confirm"
                            onEscapeKeyDown={event => { if (pending) event.preventDefault(); }}
                            onInteractOutside={event => { if (pending) event.preventDefault(); }}
                            onCloseAutoFocus={event => {
                                if (!request.trigger?.isConnected) return;
                                event.preventDefault();
                                request.trigger.focus({ preventScroll: true });
                            }}
                            {...(!request.content && { 'aria-describedby': undefined })}>
                            <DialogHeader className="cs-fluid-confirm-header">
                                <DialogPrimitive.Title className="cs-fluid-confirm-title">{request.title}</DialogPrimitive.Title>
                            </DialogHeader>
                            {request.content && <DialogPrimitive.Description asChild>
                                <div className="cs-fluid-confirm-description">{request.content}</div>
                            </DialogPrimitive.Description>}
                            {error && <p className="cs-fluid-confirm-error" role="alert">{error}</p>}
                            <DialogFooter className="cs-fluid-confirm-footer">
                                <Button variant="ghost" disabled={pending} onClick={close}>{t('common.cancel', null, '取消')}</Button>
                                <Button variant={request.danger === false ? 'primary' : 'destructive'}
                                    loading={pending} disabled={pending} onClick={confirm}>
                                    {request.okText || t('common.ok', null, '确定')}
                                </Button>
                            </DialogFooter>
                        </DialogPrimitive.Content>
                    </DialogPrimitive.Portal>
                </Dialog>
            )}
        </ConfirmContext.Provider>
    );
}

export function useFluidConfirmation() {
    return useContext(ConfirmContext);
}
