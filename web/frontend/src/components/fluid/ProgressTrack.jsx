import './progress-track.css';

export function ProgressTrack({ value, label, valueText, fill }) {
    const bounded = Math.max(0, Math.min(100, Number(value) || 0));
    return (
        <div className="cs-progress" role="progressbar" aria-label={label}
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={bounded} aria-valuetext={valueText}>
            <div className="cs-progress-track" aria-hidden="true">
                <div className="cs-progress-fill" style={{ inlineSize: `${bounded}%`, backgroundColor: fill }} />
            </div>
        </div>
    );
}
