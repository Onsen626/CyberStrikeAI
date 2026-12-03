// Test-only probe of the two official primitives. No time selector or custom keyboard handler.
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { zhCN, enUS, ru, arSA } from '@daypicker/react/locale';

const lang = document.documentElement.lang;
const locale = { 'zh-CN': zhCN, 'en-US': enUS, 'ru-RU': ru, 'ar-SA': arSA }[lang];
function Example() {
    const [text, setText] = useState('2024-06-15 03:12:34');
    return <>
        <Input aria-label="Audit timestamp" value={text} onChange={e => setText(e.target.value)} />
        <Calendar mode="single" defaultMonth={new Date(2024, 5, 1)} locale={locale}
            dir={document.documentElement.dir}
            onSelect={date => {
                if (date) setText([date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'),
                    String(date.getDate()).padStart(2,'0')].join('-') + text.slice(10));
            }} />
    </>;
}
createRoot(document.getElementById('root')).render(<Example />);
