import { forwardRef, useId } from 'react';
import { useFieldState, withField } from '@douyinfe/semi-ui';
import { Field, FieldError, FieldGroup, FieldLabel } from '../vendor/field';
import { Input as OfficialInput } from '../vendor/input';
import { Textarea as OfficialTextarea } from '../vendor/textarea';
import '../controls.css';
import './text-fields.css';

// Semi owns validation and draft values. Fluid renders the label, input and error.
export const Input = forwardRef(function Input({ className = '', ...props }, ref) {
    return (
        <span className="cs-fluid-scope">
            <OfficialInput className={`cs-fluid-text-field ${className}`} ref={ref} {...props} />
        </span>
    );
});

export const Textarea = forwardRef(function Textarea({ className = '', minRows, maxRows, style, ...props }, ref) {
    return (
        <span className="cs-fluid-scope">
            <OfficialTextarea
                className={`cs-fluid-text-field ${className}`}
                ref={ref}
                style={{
                    ...(minRows && { minHeight: `calc(${minRows}lh + 16px)` }),
                    ...(maxRows && { maxHeight: `calc(${maxRows}lh + 16px)` }),
                    ...style
                }}
                {...props}
            />
        </span>
    );
});

function bindTextField(Control) {
    const Bound = withField(forwardRef(function BoundTextField({ value, onChange, validateStatus, ...props }, ref) {
        return (
            <Control
                ref={ref}
                value={value ?? ''}
                onChange={event => onChange(event.currentTarget.value, event)}
                {...props}
            />
        );
    }));

    return function TextField({ field, label, required, ...props }) {
        const id = useId();
        const { error } = useFieldState(field);
        const message = Array.isArray(error) ? error.filter(Boolean).join(', ') : error;
        return (
            <Field data-invalid={message ? 'true' : undefined}>
                <FieldLabel id={`${id}-label`} htmlFor={id}>
                    {label}{required && <span aria-hidden="true" className="cs-fluid-field-required">*</span>}
                </FieldLabel>
                <Bound {...props} field={field} id={id} label={label} required={required} pure />
                <FieldError id={`${id}-errormessage`}>{typeof message === 'string' && message}</FieldError>
            </Field>
        );
    };
}

export function FormFields({ children }) {
    return <div className="cs-fluid-scope"><FieldGroup>{children}</FieldGroup></div>;
}

export const FormInput = bindTextField(Input);
export const FormTextarea = bindTextField(Textarea);
