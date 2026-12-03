import { Search } from 'lucide-react';
import { Input } from './TextFields';
import './search-field.css';

// Consumers own filtering, paging and request timing.
export function SearchField({ width, ...props }) {
    return <span className="cs-record-search" style={{ width }}>
        <Input {...props} />
        <Search size={16} aria-hidden="true" />
    </span>;
}
