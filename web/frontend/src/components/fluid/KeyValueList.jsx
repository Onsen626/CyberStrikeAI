import { typeClass } from './vendor/type-scale';
import './key-value-list.css';

export function KeyValueList({ items, columns = 2 }) {
    return (
        <div className="cs-fluid-scope">
            <dl className="cs-description-list" style={{ '--cs-detail-columns': columns }}>
                {items.filter(Boolean).map(({ label, value }, index) => (
                    <div className="cs-description-pair" key={index}>
                        <dt className={typeClass('caption')}>{label}</dt>
                        <dd className={typeClass('body')}>{value ?? '—'}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
