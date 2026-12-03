import { Switch } from '@base-ui/react/switch';
import './compact-switch.css';

// The caption describes the track; only the control itself is a click target.
export function RecordSwitch({ checked, onCheckedChange, labelledBy, disabled, size = 'compact' }) {
    return <Switch.Root nativeButton render={<button type="button" />}
        className="cs-record-switch" data-size={size} checked={checked} disabled={disabled}
        aria-labelledby={labelledBy} onCheckedChange={onCheckedChange}
        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }}>
        <Switch.Thumb className="cs-record-switch-thumb" />
    </Switch.Root>;
}

export function CompactSwitch(props) {
    return <RecordSwitch {...props} size="compact" />;
}
