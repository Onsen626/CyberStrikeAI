import { useId } from 'react';
import { Checkbox } from '../../components/fluid/vendor/base/checkbox';

export default function FactCheckbox({ checked, onChange, children }) {
    const id = useId();
    return (
        <label className="cs-fluid-scope project-fact-checkbox">
            <Checkbox checked={checked} aria-labelledby={id} onCheckedChange={onChange} />
            <span id={id}>{children}</span>
        </label>
    );
}
