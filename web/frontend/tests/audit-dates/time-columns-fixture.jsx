import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { zhCN, enUS, ru, arSA } from '@daypicker/react/locale';
import { Calendar } from '@/components/ui/calendar';
import { Input } from 'local-fluid/input';
import { ScrollArea } from 'local-fluid/base/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger } from 'local-fluid/base/select';

const dropdown = new URLSearchParams(location.search).get('mode') === 'select';
const lang = document.documentElement.lang;
const locale = { 'zh-CN': zhCN, 'en-US': enUS, 'ru-RU': ru, 'ar-SA': arSA }[lang];
const labels = window.libraryLabels;
const columnLabels = [labels.pickerHour, labels.pickerMinute, new Intl.DisplayNames(lang, { type: 'dateTimeField' }).of('second')];
const pad = n => String(n).padStart(2, '0');
function LibraryProbe() {
    const [text, setText] = useState('');
    const [time, setTime] = useState(false);
    const [day, clock = '00:00:00'] = text.split(' ');
    const parts = clock.split(':');
    function change(i, v) {
        setText(day + ' ' + parts.map((p, j) => i === j ? v : p).join(':'));
    }
    function apply() {
        const date = new Date(text.replace(' ', 'T'));
        const params = new URLSearchParams();
        if (text && Number.isFinite(date.getTime())) params.set('since', date.toISOString());
        fetch('/api/audit/logs?' + params);
    }
    return <>
        <Input aria-label={labels.filterSince} value={text} onChange={e => setText(e.target.value)} />
        <button onClick={() => setTime(!time)}>{time ? 'Switch to date panel' : 'Switch to time panel'}</button>
        {time ? <div style={{ display: 'flex', gap: 6 }}>{columnLabels.map((label, i) => {
            const values = Array.from({ length: i ? 60 : 24 }, (_, n) => pad(n));
            return dropdown ? <Select key={label} value={parts[i]} onValueChange={v => change(i, v)}>
                <SelectTrigger aria-label={label} /><SelectContent>
                    {values.map(v => <SelectItem key={v} value={v}>{v}</SelectItem>)}
                </SelectContent>
            </Select> : <ScrollArea key={label} role="listbox" aria-label={label} style={{ width: 60, height: 160 }}>
                {values.map(v => <div key={v} role="option" aria-selected={parts[i] === v} onClick={() => change(i, v)}>{v}</div>)}
            </ScrollArea>;
        })}</div> : <Calendar mode="single" defaultMonth={new Date(2024, 5, 1)} locale={locale} dir={document.documentElement.dir}
            onSelect={v => v && setText([v.getFullYear(), pad(v.getMonth()+1), pad(v.getDate())].join('-') + ' ' + clock)} />}
        <button onClick={apply}>{labels.filterBtn}</button>
        <style>{'[data-slot="scroll-area-viewport"]{height:100%;overflow:auto} [role="listbox"] [data-slot="scroll-area-viewport"]{max-height:180px} [role="option"]{min-height:20px}'}</style>
    </>;
}
createRoot(document.getElementById('root')).render(<LibraryProbe />);
