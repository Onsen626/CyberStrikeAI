import { MessageScroller, MessageScrollerItem, MessageScrollerContent } from '../../components/fluid/vendor/message-scroller';
/** 消息区：跟随最新回复，向上翻阅时保留阅读位置。 */
import { useEffect, useMemo, useState } from 'react';
import { Avatar, Button, Empty, Tag, Tooltip, Typography } from '@douyinfe/semi-ui';
import { IconDelete, IconRefresh, IconUser } from '../../components/icons';
import { InlineLoading } from '../../components/fluid/InlineLoading';
import { CopyButton, ErrorBanner } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { formatDateTime } from '../../lib/format';
import TurnBody from './TurnBody';
import { LIVE_STATUS_META, buildHistoryBlocks } from './stream';

const { Text } = Typography;

function ChatWelcome() {
    const t = useT();
    return (
        <div className="chat-welcome">
            <Empty
                image={null}
                title={t('chat.welcomeHeading', null, '让安全探索，从对话开始')}
            />
        </div>
    );
}

function useElapsed(startedAt, endedAt, active) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!active) return undefined;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [active]);
    if (!startedAt) return '';
    const end = active ? now : (endedAt || startedAt);
    const seconds = Math.max(0, Math.round((end - startedAt) / 1000));
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m${seconds % 60}s`;
}

function MessageRow({ message, canDelete, onDeleteTurn }) {
    const t = useT();
    const isUser = message.role === 'user';
    const isSystem = message.role === 'system';
    const blocks = useMemo(() => buildHistoryBlocks(message), [message]);
    const time = message.createdAt ? formatDateTime(message.createdAt) : '';
    const content = String(message.content || '');

    if (isSystem) {
        return (
            <div className="chat-system-row" key={message.id}>
                <Text type="tertiary">{content}</Text>
            </div>
        );
    }

    return (
        <div className={`chat-msg ${isUser ? 'chat-msg-user' : 'chat-msg-assistant'}`} key={message.id}>
            <Avatar size="small" color={isUser ? 'grey' : 'blue'} className="chat-avatar" aria-hidden="true">
                {isUser ? <IconUser /> : 'AI'}
            </Avatar>
            <div className="chat-bubble">
                <div className="chat-bubble-head">
                    <span className="chat-bubble-role">{isUser ? t('chat.you', null, '我') : t('chat.assistant', null, '助手')}</span>
                    {time && <span className="chat-bubble-time">{time}</span>}
                    <span className="chat-bubble-actions">
                        {!isUser && content && <CopyButton text={content} size="small" />}
                        {canDelete && isUser && message.id && (
                            <Tooltip content={t('chat.deleteTurnTitle', null, '删除本轮')}>
                                <Button
                                    size="small"
                                    theme="borderless"
                                    type="danger"
                                    icon={<IconDelete />}
                                    aria-label={t('chat.deleteTurnTitle', null, '删除本轮')}
                                    onClick={() => onDeleteTurn(message)}
                                />
                            </Tooltip>
                        )}
                    </span>
                </div>
                {content || blocks.length > 0
                    ? <TurnBody text={content} blocks={blocks} events={null} isAssistant={!isUser} />
                    : <Text type="tertiary">—</Text>}
            </div>
        </div>
    );
}

function LiveRow({ live }) {
    const t = useT();
    const meta = LIVE_STATUS_META[live.status] || LIVE_STATUS_META.streaming;
    const elapsed = useElapsed(live.startedAt, live.endedAt, live.status === 'streaming');
    return (
        <div className="chat-msg chat-msg-assistant chat-msg-live">
            <Avatar size="small" color="blue" className="chat-avatar">AI</Avatar>
            <div className="chat-bubble">
                <div className="chat-bubble-head">
                    <span className="chat-bubble-role">{t('chat.assistant', null, '助手')}</span>
                    <Tag size="small" color={meta.color} shape="circle">{meta.label}</Tag>
                    {elapsed && <span className="chat-bubble-time">{elapsed}</span>}
                    {live.statusText && <span className="chat-live-status">{live.statusText}</span>}
                </div>
                <TurnBody
                    isAssistant
                    text={live.text}
                    blocks={live.blocks}
                    events={live.events}
                    streaming={live.status === 'streaming'}
                    openReasoning={live.status === 'streaming'}
                />
                {live.error && <div className="chat-live-error">{live.error}</div>}
                {live.notice && <div className="chat-live-notice">{live.notice}</div>}
                {live.finalizable === false && (
                    <div className="chat-live-notice">本轮回复未通过最终化校验，内容可能不完整。</div>
                )}
            </div>
        </div>
    );
}

export default function MessageList({
    conversationId,
    messages,
    live,
    loading,
    error,
    onRetry,
    canDelete,
    onDeleteTurn
}) {
    const t = useT();
    const list = Array.isArray(messages) ? messages : [];
    return (
        <div className="cs-fluid-scope">
            <MessageScroller key={JSON.stringify([conversationId, loading && !list.length && !live])} initialReadingTarget=".chat-message-column > :last-child [data-chat-summary]" className="chat-message-wrap" viewportClassName="chat-messages"
                label={t('chat.messageRegionLabel', null, '对话消息')}>
                <MessageScrollerContent className="chat-message-column" aria-busy={loading || live?.status === 'streaming'}>
                    <ErrorBanner error={error} onRetry={onRetry} />
                    {loading && !list.length && !live && <InlineLoading className="chat-loading" />}
                    {!loading && !list.length && !live && <ChatWelcome />}
                    {list.map(message => (
                        <MessageScrollerItem key={message.id} anchor={message.role === 'user' && String(message.id).startsWith('local-')}>
                            <MessageRow message={message} canDelete={canDelete} onDeleteTurn={onDeleteTurn} />
                        </MessageScrollerItem>
                    ))}
                    {live && <MessageScrollerItem><LiveRow live={live} /></MessageScrollerItem>}
                    {error && !loading && (
                        <Button icon={<IconRefresh />} theme="borderless" onClick={onRetry} className="chat-retry-inline">
                            {t('common.refresh', null, '刷新')}
                        </Button>
                    )}
                </MessageScrollerContent>
            </MessageScroller>
        </div>
    );
}
