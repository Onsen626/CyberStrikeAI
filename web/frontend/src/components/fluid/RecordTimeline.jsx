import './record-timeline.css';

export function RecordTimeline({ items, labelledBy, empty, className = '' }) {
    const classes = `cs-record-timeline ${className}`;
    if (!items.length) return <div className={classes}>{empty}</div>;
    return (
        <ol role="list" aria-labelledby={labelledBy} className={classes}>
            {items.map(({ id, tone, content, time }) => (
                <li key={id} data-tone={tone}>
                    <div className="cs-record-timeline-content">
                        {content}
                        {time && <div className="cs-record-timeline-time">{time}</div>}
                    </div>
                </li>
            ))}
        </ol>
    );
}
