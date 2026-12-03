import { useContext, useRef, useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { TriangleAlert, X } from 'lucide-react';
import { useT } from '../../lib/i18n';
import { Button } from './Button';
import { PopupPortalContainerContext } from './popup-portal-context';
import './confirmation-popover.css';

export function ConfirmationPopover({ trigger, title, onConfirm }) {
    const t = useT();
    const container = useContext(PopupPortalContainerContext);
    const cancel = useRef(null);
    const [open, setOpen] = useState(false);
    const [pending, setPending] = useState(false);

    const confirm = async () => {
        if (pending) return;
        setPending(true);
        try {
            await onConfirm();
            setOpen(false);
        } catch {
            // The caller owns failure feedback; leave the same confirmation available.
        } finally {
            setPending(false);
        }
    };

    return (
        <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger render={trigger} />
            <Popover.Portal container={container ?? undefined}>
                <Popover.Positioner sideOffset={4} align="start" collisionPadding={8} className="cs-confirm-popover-positioner">
                    <Popover.Popup className="cs-confirm-popover"
                        initialFocus={type => type === 'keyboard' ? cancel.current : false}>
                        <div className="cs-confirm-popover-heading">
                            <TriangleAlert className="cs-confirm-popover-warning" aria-hidden="true" />
                            <Popover.Title>{title}</Popover.Title>
                            <Popover.Close aria-label={t('common.close', null, '关闭')}
                                render={<Button variant="ghost" size="icon-compact" />}>
                                <X aria-hidden="true" />
                            </Popover.Close>
                        </div>
                        <div className="cs-confirm-popover-actions">
                            <Popover.Close ref={cancel} render={<Button variant="ghost" size="compact" />}>
                                {t('common.cancel', null, '取消')}
                            </Popover.Close>
                            <Button variant="primary" size="compact" disabled={pending} loading={pending} onClick={confirm}>
                                {t('common.ok', null, '确定')}
                            </Button>
                        </div>
                    </Popover.Popup>
                </Popover.Positioner>
            </Popover.Portal>
        </Popover.Root>
    );
}
