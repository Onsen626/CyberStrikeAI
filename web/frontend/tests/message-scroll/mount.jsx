import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MessageScroller, MessageScrollerContent } from '../../src/components/fluid/vendor/message-scroller';

function Directory() {
    const [count, setCount] = useState(60);
    return <>
        <button onClick={() => setCount(n => n + 1)}>追加一行</button>
        <MessageScroller label="馆藏目录" viewportClassName="viewport">
            <MessageScrollerContent>
                {Array.from({length: count}, (_, i) => <p key={i}>馆藏条目 {i + 1}</p>)}
            </MessageScrollerContent>
        </MessageScroller>
    </>;
}

createRoot(document.getElementById('root')).render(<Directory />);
