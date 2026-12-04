import { useEffect } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import './progress-track.css';

// Match the existing progress readout's linear 300ms count-up or count-down.
const readoutTransition = { duration: 0.3, ease: 'linear' };

function ProgressValue({ value }) {
    const displayed = useMotionValue(value);
    const percentage = useTransform(displayed, current => `${Math.trunc(current)}%`);
    const reducedMotion = useReducedMotion();

    useEffect(() => {
        if (reducedMotion) {
            displayed.set(value);
        } else if (displayed.get() !== value) {
            const animation = animate(displayed, value, readoutTransition);
            return () => animation.stop();
        }
    }, [displayed, reducedMotion, value]);

    return <motion.span className="cs-progress-value" aria-hidden="true">{percentage}</motion.span>;
}

export function ProgressTrack({ value, label, valueText, fill, showPercent = false, className }) {
    const bounded = Math.max(0, Math.min(100, Number(value) || 0));
    return (
        <div className={className ? `cs-progress ${className}` : 'cs-progress'} role="progressbar" aria-label={label}
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={bounded} aria-valuetext={valueText}>
            <div className="cs-progress-track" aria-hidden="true">
                <div className="cs-progress-fill" style={{ inlineSize: `${bounded}%`, backgroundColor: fill }} />
            </div>
            {showPercent && <ProgressValue value={bounded} />}
        </div>
    );
}
