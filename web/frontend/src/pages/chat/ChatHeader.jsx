import { History, Plus } from '../../components/icons';
import { Button } from '../../components/fluid/Button';
import { DisplayBadge } from '../../components/fluid/DisplayBadge';
import { RefreshButton } from '../../components/fluid/RefreshButton';
import { typeClass } from '../../components/fluid/vendor/type-scale';
import { useT } from '../../lib/i18n';

const MODE_TAG = {
    single: { key: 'chat.agentModePiSingle', label: '单代理', color: 'blue' },
    deep: { key: 'chat.agentModeDeep', label: 'Deep', color: 'purple' },
    plan_execute: { key: 'chat.agentModePlanExecuteLabel', label: 'Plan-Execute', color: 'orange' },
    supervisor: { key: 'chat.agentModeSupervisorLabel', label: 'Supervisor', color: 'green' }
};

function HeaderBadge({ tone, children }) {
    return <DisplayBadge tone={tone} className="chat-header-badge"
        style={{ color: `rgb(var(--semi-${tone}-8))`, backgroundColor: `rgba(var(--semi-${tone}-5), 0.15)` }}>
        {children}
    </DisplayBadge>;
}

export default function ChatHeader({
    conversation, mode, hitlCount, conversationId, canWrite, onCreate, sidebarOpen, onToggleSidebar, onRefresh
}) {
    const t = useT();
    const modeTag = MODE_TAG[mode] || MODE_TAG.single;
    const title = conversation?.title || t('chat.newChat', null, '新对话');
    const historyLabel = t('chat.historyTitle', null, '历史会话');

    return (
        <header className="chat-header">
            <div className="chat-header-main">
                <div className="cs-fluid-scope">
                    <div className="chat-header-heading">
                        <h3 className={`chat-header-title ${typeClass('title')}`} title={title}>{title}</h3>
                        <div className="chat-header-tags">
                            {conversation?.pinned && <HeaderBadge tone="amber">{t('chat.pinned', null, '已置顶')}</HeaderBadge>}
                            <HeaderBadge tone={modeTag.color}>{t(modeTag.key, null, modeTag.label)}</HeaderBadge>
                            {hitlCount > 0 && (
                                <HeaderBadge tone="orange">
                                    {t('chat.pendingApprovals', { count: hitlCount }, `待审批 ${hitlCount}`)}
                                </HeaderBadge>
                            )}
                        </div>
                    </div>
                    <span className={`chat-header-description ${typeClass('caption')}`}>
                        {conversationId
                            ? t('chat.conversationHint', null, '会话历史与工具执行过程会自动落库')
                            : t('chat.newConversationHint', null, '输入内容即可创建新对话')}
                    </span>
                </div>
            </div>
            <div className="chat-header-actions">
                <Button variant="secondary" leadingIcon={Plus} onClick={onCreate} disabled={!canWrite}>
                    {t('chat.createConversation', null, '新建对话')}
                </Button>
                <Button variant="secondary" id="chat-history-trigger" leadingIcon={History} className="chat-header-history"
                    aria-haspopup="dialog" aria-expanded={sidebarOpen} aria-label={historyLabel} onClick={onToggleSidebar}>
                    {historyLabel}
                </Button>
                {conversationId && (
                    <RefreshButton
                        variant="ghost"
                        className="chat-header-refresh"
                        title={t('chat.refreshConversationHint', null, '重新读取会话列表、消息、待审批项和执行计划')}
                        onClick={onRefresh}
                    >
                        {t('chat.refreshConversation', null, '刷新对话')}
                    </RefreshButton>
                )}
            </div>
        </header>
    );
}
