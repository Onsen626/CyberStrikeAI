import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Button as OfficialButton } from './vendor/button';
import './controls.css';

export const Button = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<typeof OfficialButton>>(
    function Button({ type = 'button', className = '', ...props }, ref) {
        return <span className="cs-fluid-scope"><OfficialButton type={type} ref={ref} className={`cs-fluid-control ${className}`} {...props} /></span>;
    }
);
