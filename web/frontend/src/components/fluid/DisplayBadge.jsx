import { Badge } from './vendor/badge';
import './controls.css';

export function DisplayBadge({ tone = 'gray', size = 'small', ...props }) {
    return (
        <span className="cs-fluid-scope">
            <Badge color={tone === 'grey' ? 'gray' : tone} size={size === 'small' ? 'compact' : 'default'} {...props} />
        </span>
    );
}
