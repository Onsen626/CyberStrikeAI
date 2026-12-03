import { useEffect, useId, useState } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Bell } from 'lucide-react';
import { Button } from '../components/fluid/Button';
import { DisplayBadge } from '../components/fluid/DisplayBadge';
import './notifications.css';
import { api } from '../lib/http';
import { useT } from '../lib/i18n';
import { toastError } from '../components/ui';
import { formatDateTime } from '../lib/format';
import { useInterval } from '../components/hooks';

export function NotificationsBell({ navigate }) {
    const t = useT();
    const countId = useId();
    const title = t('notifications.title', null, '通知');
    const [items, setItems] = useState([]);
    const [pending, setPending] = useState(0);
    const [visible, setVisible] = useState(false);
    const [marking, setMarking] = useState(false);

    const load = async () => {
        try {
            const summary = await api.get('/notifications/summary', { limit: 80, lang: document.documentElement.lang || 'zh-CN' });
            const list = Array.isArray(summary?.items) ? summary.items : [];
            setItems(list);
            setPending(summary?.unreadCount ?? list.filter(item => !item.read).length);
        } catch (error) {
            /* 通知属于辅助信息，失败不打扰 */
        }
    };

    useEffect(() => { load(); }, []);
    useInterval(load, 60000);

    const markSeen = async () => {
        const ids = items.filter(item => !item.read).map(item => item.id).filter(Boolean);
        if (!ids.length || marking) return;
        setMarking(true);
        try {
            await api.post('/notifications/read', { eventIds: ids });
            await load();
        } catch (error) {
            toastError(error);
        } finally {
            setMarking(false);
        }
    };

    const openItem = item => {
        setVisible(false);
        if (item.type === 'vulnerability_created' && item.vulnerabilityId) navigate(`/vulnerabilities?id=${encodeURIComponent(item.vulnerabilityId)}`);
        else if ((item.type === 'task_completed' || item.type === 'long_running_tasks') && item.conversationId) navigate(`/chat?conversation=${encodeURIComponent(item.conversationId)}`);
        else if (item.type === 'task_failed') navigate('/mcp-monitor');
        else if (item.type === 'hitl_pending') navigate('/hitl');
        else if (item.type === 'c2_session_online') navigate('/c2-sessions');
    };

    return (
        <Popover.Root open={visible} onOpenChange={setVisible}>
            <span className="cs-notification-anchor">
                <Popover.Trigger render={<Button variant="ghost" size="icon" active={visible} />}
                    aria-label={title} aria-describedby={pending > 0 ? countId : undefined}>
                    <Bell aria-hidden="true" />
                </Popover.Trigger>
                {pending > 0 && <span id={countId} className="cs-notification-count">
                    <DisplayBadge tone="red">{pending > 99 ? '99+' : pending}</DisplayBadge>
                </span>}
            </span>
            <Popover.Portal>
                <Popover.Positioner align="end" sideOffset={6} className="cs-notification-positioner">
                    <Popover.Popup className="cs-notification-panel cs-notification-popup">
                        <div className="cs-notification-head">
                            <Popover.Title className="cs-notification-heading">{title}</Popover.Title>
                            <Button size="compact" variant="ghost" onClick={markSeen} loading={marking}>{t('notifications.markAllRead', null, '全部标记已读')}</Button>
                        </div>
                        <div className="cs-notification-list">
                            {items.length === 0 && <span className="cs-notification-empty">{t('notifications.empty', null, '暂无新通知')}</span>}
                            {items.map(item => (
                                <button type="button" key={item.id || `${item.type}-${item.ts}`} className="cs-notification-item" onClick={() => openItem(item)}>
                                    <span className={`cs-notification-dot level-${item.level || 'p2'}`} />
                                    <span className="cs-notification-body">
                                        <span className="cs-notification-title">{item.title || item.message || item.type}</span>
                                        <span className="cs-notification-meta">
                                            {item.ts ? formatDateTime(item.ts) : ''}
                                            {item.count > 1 ? ` · ×${item.count}` : ''}
                                        </span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    </Popover.Popup>
                </Popover.Positioner>
            </Popover.Portal>
        </Popover.Root>
    );
}
