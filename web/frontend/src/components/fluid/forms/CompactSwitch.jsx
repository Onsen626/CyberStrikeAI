import { Switch } from '@base-ui/react/switch';
import './compact-switch.css';

// Track and thumb only: the adjacent caption is descriptive, not a click target.
export function CompactSwitch({ checked, onCheckedChange, labelledBy }) {
    return <Switch.Root nativeButton render={<button type="button" />}
        className="cs-record-switch" checked={checked} aria-labelledby={labelledBy}
        onCheckedChange={onCheckedChange}
        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}>
        <Switch.Thumb className="cs-record-switch-thumb" />
    </Switch.Root>;
}
