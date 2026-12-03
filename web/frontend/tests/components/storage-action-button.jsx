import '@douyinfe/semi-ui/react19-adapter';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button as SemiButton } from '@douyinfe/semi-ui';
import { Button as FluidButton } from '../../src/components/fluid/Button';
import { StorageActionButton } from '../../src/pages/settings/sections/StorageActionButton';
import '../../src/styles/app.css';
import '../../src/pages/settings/sections/storage-actions.css';

const params = new URLSearchParams(location.search);
const mode = params.get('mode');
const disabled = params.has('disabled');

function Example() {
    const [waiting, setWaiting] = useState(false);
    const [count, setCount] = useState(0);
    useEffect(() => {
        const change = event => setWaiting(event.detail);
        window.addEventListener('book-fixture-wait', change);
        return () => window.removeEventListener('book-fixture-wait', change);
    }, []);
    const onClick = () => setCount(n => n + 1);
    return (
        <div data-waiting={waiting}>
            <button type="button">前一项</button>
            {mode === 'legacy'
                ? <SemiButton theme="solid" type="primary" disabled={disabled} loading={waiting} onClick={onClick}>书目归档</SemiButton>
                : mode === 'native'
                    ? <FluidButton variant="primary" className="settings-storage-action" disabled={disabled} loading={waiting} onClick={onClick}>书目归档</FluidButton>
                    : <StorageActionButton variant="primary" disabled={disabled} busy={waiting} onClick={onClick}>书目归档</StorageActionButton>}
            <button type="button">后一项</button>
            <output aria-label="激活次数">{count}</output>
        </div>
    );
}

createRoot(document.getElementById('root')).render(<Example />);
