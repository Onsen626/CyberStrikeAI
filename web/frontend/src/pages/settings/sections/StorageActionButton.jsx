import { LoaderCircle } from '../../../components/icons';
import { Button } from '../../../components/fluid/Button';
import './storage-actions.css';

export function StorageActionButton({ busy, disabled, ...props }) {
    const waiting = Boolean(busy && !disabled);
    return (
        // Semi's text-only button swaps to IconButton while waiting, dropping focus
        // on both transitions. Once focused again, the waiting button accepts keys.
        <Button key={waiting ? 'waiting' : 'idle'} {...props} className="settings-storage-action"
            disabled={disabled} aria-busy={waiting || undefined} leadingIcon={waiting ? LoaderCircle : undefined} />
    );
}
