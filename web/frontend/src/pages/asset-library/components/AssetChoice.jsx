import { useRef } from 'react';
import { X } from '../../../components/icons';
import { Button } from '../../../components/fluid/Button';
import { Select, SelectTrigger, SelectContent, SelectItem } from '../../../components/fluid/vendor/base/select';
import { useT } from '../../../lib/i18n';

export function AssetChoice({ label, options, value, onChange, disabled, clearable, inForm = false }) {
    const t = useT();
    const trigger = useRef(null);
    return (
        <div className={inForm ? "asset-filter-field asset-form-choice" : "asset-filter-field"}>
            <Select value={value} disabled={disabled} onValueChange={onChange}>
                <SelectTrigger ref={trigger} className={clearable && value ? "w-full min-w-0 pr-9" : "w-full min-w-0"} aria-label={label}
                    placeholder={options.find(item => item.value === '')?.label || label} />
                <SelectContent className="asset-filter-menu">
                    {options.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                </SelectContent>
            </Select>
            {clearable && value && <Button variant="ghost" className="asset-filter-clear" disabled={disabled}
                tabIndex={inForm ? -1 : undefined} aria-label={`${t('assets.clearSelection')}：${label}`}
                onClick={() => { onChange(''); trigger.current?.focus(); }}><X size={14} /></Button>}
        </div>
    );
}
