import { useLayoutEffect, useRef } from 'react';
import { withField } from '@douyinfe/semi-ui';
import { Textarea } from '../../components/fluid/forms/TextFields';

// Keep the original 10–24 rows even when the browser uses fixed field sizing.
const bodyStyle = {
    boxSizing: 'border-box', fieldSizing: 'fixed', lineHeight: '20px',
    borderWidth: 1, padding: '4px 12px',
    minHeight: 'calc(10lh + 10px)', maxHeight: 'calc(24lh + 10px)'
};

function fitBody(el) {
    const scroll = el.scrollTop;
    el.style.height = 'auto';
    // scrollHeight includes padding; the border-box height also includes both borders.
    el.style.height = (el.scrollHeight + 2) + 'px';
    el.scrollTop = scroll;
}

function KnowledgeBody({ value, onChange, validateStatus, ...props }) {
    const ref = useRef(null);
    useLayoutEffect(() => { fitBody(ref.current); }, [value]);
    useLayoutEffect(() => {
        const el = ref.current;
        let width = el.offsetWidth;
        const observer = new ResizeObserver(() => {
            if (width === el.offsetWidth) return;
            width = el.offsetWidth;
            fitBody(el);
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return <Textarea {...props} ref={ref} style={bodyStyle} value={value ?? ''}
        onChange={event => onChange(event.currentTarget.value, event)} />;
}

export const KnowledgeBodyField = withField(KnowledgeBody);
