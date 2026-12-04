import '@douyinfe/semi-ui/react19-adapter';
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DatePicker } from '@douyinfe/semi-ui';
import { Input } from '../../src/components/fluid/forms/TextFields';
import '../../src/styles/app.css';

// The test uses only the props delivered by DatePicker's triggerRender slot.
// Input text still goes to Semi; there is no new parser or date panel here.
function renderTrigger({ placeholder, inputValue, inputRef, onChange, onEnterPress, onBlur, onFocus }, committedText) {
    return (
        <Input placeholder={placeholder} value={inputValue ?? committedText ?? ''} ref={inputRef}
            onChange={event => onChange(event.currentTarget.value, event)}
            onKeyDown={event => {
                if (event.key === 'Enter') onEnterPress(event.currentTarget.value);
            }}
            onBlur={event => onBlur(event.currentTarget.value, event)} onFocus={onFocus} />
    );
}

function BookHistory() {
    const [since, setSince] = useState(null);
    const [until, setUntil] = useState(null);
    const apply = () => {
        const params = new URLSearchParams({ page: '1', page_size: '20' });
        if (since?.date) params.set('since', since.date.toISOString());
        if (until?.date) params.set('until', until.date.toISOString());
        fetch('/api/audit/logs?' + params);
    };
    return (
        <div className="book-history-filters">
            <input placeholder="书目搜索" />
            <DatePicker type="dateTime" style={{ width: 200 }} placeholder="开始时间"
                value={since?.date || undefined} onChange={(date, text) => setSince({ date, text })}
                triggerRender={props => renderTrigger(props, since?.text)} />
            <DatePicker type="dateTime" style={{ width: 200 }} placeholder="结束时间"
                value={until?.date || undefined} onChange={(date, text) => setUntil({ date, text })}
                triggerRender={props => renderTrigger(props, until?.text)} />
            <button type="button" onClick={apply}>筛选</button>
            <style>{'.book-history-filters {display:flex; flex-wrap:wrap; align-items:center; gap:8px} .book-history-filters input {box-sizing:border-box}'}</style>
        </div>
    );
}

createRoot(document.querySelector('main')).render(<BookHistory />);
