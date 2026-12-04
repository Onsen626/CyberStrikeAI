import { Button, Space, Switch } from '@douyinfe/semi-ui';
import { SectionCard, ErrorBanner } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { formatDateTime } from '../../lib/format';
import { eventText } from './labels';

export default function LogsTab({ events, error, autoRefresh, onAutoRefreshChange, onRefresh }) {
    const t = useT();
    const ordered = [...events].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id);
    return <SectionCard title="运行日志" description="按事件发生时间从早到晚排列。"
        extra={<Space><label>自动刷新 <Switch size="small" checked={autoRefresh} onChange={onAutoRefreshChange} aria-label="自动刷新" /></label>
            <Button size="small" onClick={onRefresh}>立即刷新</Button></Space>}>
        <ErrorBanner error={error} onRetry={onRefresh} />
        {ordered.length ? <ol className="assessment-log">{ordered.map(event => (
            <li key={event.id}>
                <time dateTime={event.created_at}>{formatDateTime(event.created_at)}</time>
                <strong>{eventText(t, event.kind)}</strong>
                <span className="assessment-event-message">{event.message}</span>
            </li>
        ))}</ol> : !error && <p>暂无运行记录</p>}
    </SectionCard>;
}
