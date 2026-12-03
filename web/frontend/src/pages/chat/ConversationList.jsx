/** 左侧会话列表：搜索、项目过滤、分页、新建/重命名/置顶/删除/批量删除。 */
import { useEffect, useId, useMemo, useState } from 'react';
import { IconChevronDown, IconFolder, IconStar } from '@douyinfe/semi-icons';
import { PencilLine, Plus, Star, Trash2 } from 'lucide-react';
import { Button as FluidButton } from '../../components/fluid/Button';
import { CompactPagination } from '../../components/fluid/CompactPagination';
import { ConfirmationPopover } from '../../components/fluid/ConfirmationPopover';
import { RefreshButton } from '../../components/fluid/RefreshButton';
import { SkeletonParagraph } from '../../components/fluid/SkeletonParagraph';
import { SearchField } from '../../components/fluid/forms/SearchField';
import { Input } from '../../components/fluid/forms/TextFields';
import { Checkbox } from '../../components/fluid/vendor/base/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger } from '../../components/fluid/vendor/base/select';
import { Tooltip } from '../../components/fluid/vendor/base/tooltip';
import { typeClass } from '../../components/fluid/vendor/type-scale';
import { ErrorBanner } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { formatDateTime } from '../../lib/format';

const allProjectsValue = 'all';
const filterValue = id => id ? `project:${id}` : allProjectsValue;

function HistoryEmpty({ visible, title, summary }) {
    return (
        <div role="status">
            {visible && (
                <div className="cs-fluid-scope">
                    <div className="chat-sidebar-empty">
                        <p className={typeClass('title')}>{title}</p>
                    </div>
                    {summary && <p className={`chat-conv-empty-summary ${typeClass('subtitle')}`}>{summary}</p>}
                </div>
            )}
        </div>
    );
}

function ConversationAction({ label, icon: Icon, tone, onClick }) {
    const hintId = useId();
    const [hintOpen, setHintOpen] = useState(false);
    return (
        <Tooltip content={<span id={hintId} role="tooltip" aria-hidden={!hintOpen || undefined}>{label}</span>}
            contentClassName="chat-conv-tooltip" delayDuration={50} onOpenChange={setHintOpen}>
            <FluidButton className="chat-conv-action" data-tone={tone} size="icon" variant="ghost"
                aria-label={label} aria-describedby={hintOpen ? hintId : undefined} onClick={onClick}>
                <Icon aria-hidden="true" />
            </FluidButton>
        </Tooltip>
    );
}

function ConversationRow({
    item, active, editing, editingTitle, onStartEdit, onEditingTitle, onCommitEdit, onCancelEdit,
    onSelect, onPin, onDelete, canWrite, canDelete, selected, onToggleSelect, batchMode
}) {
    const t = useT();
    const checkboxId = useId();
    const renameLabel = t('chat.renameConversationTitle', null, '重命名');
    const title = String(item.title || t('chat.untitled', null, '未命名对话'));
    return (
        <li className={`chat-conv-item ${active ? 'is-active' : ''}`}>
            {batchMode && (
                <label className="chat-conv-check" htmlFor={checkboxId}>
                    <span className="cs-fluid-scope">
                        <Checkbox id={checkboxId} aria-label={`${t('chat.selectConversation', null, '选择对话')}：${title}`}
                            checked={selected} onCheckedChange={checked => onToggleSelect(item.id, checked)} />
                    </span>
                </label>
            )}
            {editing ? (
                <form className="chat-conv-edit" aria-label={renameLabel} onSubmit={event => {
                    event.preventDefault();
                    onCommitEdit();
                }}>
                    <Input
                        size="compact"
                        aria-label={renameLabel}
                        value={editingTitle}
                        autoFocus
                        onChange={event => onEditingTitle(event.currentTarget.value)}
                        onKeyDown={event => {
                            if (event.key === 'Escape') onCancelEdit();
                        }}
                    />
                    <div className="chat-conv-edit-actions">
                        <FluidButton type="submit" size="compact">{t('common.save', null, '保存')}</FluidButton>
                        <FluidButton size="compact" variant="ghost" onClick={onCancelEdit}>{t('common.cancel', null, '取消')}</FluidButton>
                    </div>
                </form>
            ) : (
                <>
                    <button type="button" className="chat-conv-main" aria-current={active ? 'true' : undefined} title={title} onClick={() => onSelect(item.id)}>
                        <span className="chat-conv-title">
                            {item.pinned && <IconStar size="small" className="chat-conv-pin" />}
                            <span className="chat-conv-title-text">{title}</span>
                        </span>
                        <span className="chat-conv-meta">
                            {formatDateTime(item.updatedAt || item.createdAt)}
                        </span>
                    </button>
                    {!batchMode && (
                        <div className="chat-conv-actions">
                            {canWrite && <>
                                <ConversationAction label={renameLabel} icon={PencilLine} onClick={() => onStartEdit(item)} />
                                <ConversationAction label={item.pinned ? t('chat.unpin', null, '取消置顶') : t('chat.pin', null, '置顶')}
                                    icon={Star} tone={item.pinned ? 'warning' : 'tertiary'} onClick={() => onPin(item)} />
                            </>}
                            {canDelete && (
                                <ConfirmationPopover
                                    title={t('chat.deleteConversationConfirm', null, '确认删除该对话？删除后不可恢复。')}
                                    onConfirm={() => onDelete(item)}
                                    trigger={<FluidButton className="chat-conv-delete" size="icon-compact" variant="ghost"
                                        aria-label={t('chat.deleteConversationTitle', null, '删除对话')}><Trash2 aria-hidden="true" /></FluidButton>}
                                />
                            )}
                        </div>
                    )}
                </>
            )}
        </li>
    );
}

export default function ConversationList({
    items, groups, expandedGroup, groupTotal, onToggleGroup, loading, error, onRetry,
    search, onSearch, projectId, onProjectChange, projects,
    page, pageSize, onPageChange,
    selectedId, onSelect, onCreate,
    onRename, onPin, onDelete, onBatchDelete,
    canWrite, canDelete
}) {
    const t = useT();
    const list = items;
    const groupContentId = useId();
    const selectPageId = useId();
    const batchBarId = useId();
    const selectPageLabel = t('chat.selectPage', null, '全选本页');
    const historyLabel = t('chat.conversations', null, '会话');
    const emptyLabel = t('chat.noHistoryConversations', null, '暂无历史对话');
    const createLabel = t('chat.newChat', null, '新建对话');
    const refreshLabel = t('chat.refreshConversationList', null, '刷新会话列表');
    const [editingId, setEditingId] = useState('');
    const [editingTitle, setEditingTitle] = useState('');
    const [batchMode, setBatchMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const allSelected = list.length > 0 && list.every(item => selectedIds.includes(item.id));
    const partiallySelected = !allSelected && list.some(item => selectedIds.includes(item.id));

    useEffect(() => {
        setSelectedIds([]);
        setBatchMode(false);
    }, [page, projectId, search, expandedGroup]);

    const projectOptions = useMemo(() => ([
        { value: allProjectsValue, id: '', label: t('chat.filterAllProjects', null, '全部项目') },
        ...(Array.isArray(projects) ? projects : []).map(project => ({
            value: filterValue(project.id),
            id: project.id,
            label: project.name || project.id
        }))
    ]), [projects, t]);

    const toggleSelect = (id, checked) => {
        setSelectedIds(prev => (checked ? [...new Set([...prev, id])] : prev.filter(item => item !== id)));
    };

    const startEdit = item => {
        setEditingId(item.id);
        setEditingTitle(String(item.title || ''));
    };

    const commitEdit = () => {
        const id = editingId;
        const title = editingTitle.trim();
        setEditingId('');
        if (!id || !title) return;
        onRename(id, title);
    };

    const groupContents = (
        <>
            {loading && !list.length && <SkeletonParagraph rows={6} />}
            <HistoryEmpty visible={!loading && !error && !list.length} title={emptyLabel}
                summary={t('common.noData', null, '暂无数据')} />
            {list.length > 0 && (
                <ul className="chat-conv-rows" role="list" aria-label={groups.find(group => group.id === expandedGroup)?.title}>
                    {list.map(item => (
                        <ConversationRow
                            key={item.id}
                            item={item}
                            active={item.id === selectedId}
                            editing={editingId === item.id}
                            editingTitle={editingTitle}
                            onStartEdit={startEdit}
                            onEditingTitle={setEditingTitle}
                            onCommitEdit={commitEdit}
                            onCancelEdit={() => setEditingId('')}
                            onSelect={onSelect}
                            onPin={onPin}
                            onDelete={onDelete}
                            canWrite={canWrite}
                            canDelete={canDelete}
                            batchMode={batchMode}
                            selected={selectedIds.includes(item.id)}
                            onToggleSelect={toggleSelect}
                        />
                    ))}
                </ul>
            )}
        </>
    );

    return (
        <div className="chat-sidebar-inner">
            <div className="chat-sidebar-head">
                <div className="cs-fluid-scope">
                    <h2 className={`chat-sidebar-title ${typeClass('title', 'compact')}`}>{historyLabel}</h2>
                </div>
                <FluidButton variant="ghost" className="chat-sidebar-action chat-new-chat" onClick={onCreate} disabled={!canWrite}>
                    <span className="chat-new-chat-label"><Plus size={16} aria-hidden="true" />{createLabel}</span>
                </FluidButton>
            </div>
            <div className="chat-sidebar-filters">
                <SearchField
                    width="100%"
                    aria-label={t('chat.searchHistory', null, '搜索历史对话')}
                    placeholder={t('chat.searchHistory', null, '搜索历史对话')}
                    value={search}
                    onChange={event => onSearch(event.currentTarget.value)}
                    onClear={() => onSearch('')}
                    clearLabel={t('common.clearSearch', null, '清除搜索')}
                />
                <span className="cs-fluid-scope">
                    <Select value={filterValue(projectId)} onValueChange={value => {
                        const option = projectOptions.find(item => item.value === value);
                        if (option) onProjectChange(option.id);
                    }}>
                        <SelectTrigger className="chat-sidebar-project" aria-label={t('chat.filterByProject', null, '按项目过滤')} />
                        <SelectContent className="chat-sidebar-project-menu">
                            {projectOptions.map((option, index) => (
                                <SelectItem key={option.value} value={option.value} index={index}>{option.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </span>
            </div>
            <div className="chat-sidebar-tools">
                <span className="cs-fluid-scope">
                    <span className={`chat-sidebar-caption chat-sidebar-recent ${typeClass('caption')}`}>
                        {t('chat.recentConversations', null, '最近对话')} · {groups.reduce((total, group) => total + group.total, 0)}
                    </span>
                </span>
                <div className="chat-sidebar-tools-actions">
                    {canDelete && list.length > 0 && (
                        <FluidButton
                            size="compact"
                            variant={batchMode ? 'primary' : 'ghost'}
                            className="chat-sidebar-action chat-batch-toggle"
                            aria-expanded={batchMode}
                            aria-controls={batchMode ? batchBarId : undefined}
                            onClick={() => {
                                setBatchMode(!batchMode);
                                setSelectedIds([]);
                            }}
                        >
                            {batchMode ? t('common.cancel', null, '取消') : t('chat.batchManage', null, '批量管理')}
                        </FluidButton>
                    )}
                    <RefreshButton
                        variant="ghost"
                        appearance="legacy-ghost-icon"
                        className="chat-sidebar-refresh"
                        iconLabel={refreshLabel}
                        title={refreshLabel}
                        onClick={onRetry}
                    />
                </div>
            </div>
            {batchMode && (
                <div className="chat-batch-bar" id={batchBarId}>
                    <label className="chat-batch-select-all" htmlFor={selectPageId}>
                        <span className="cs-fluid-scope">
                            <Checkbox id={selectPageId} aria-label={selectPageLabel} checked={allSelected}
                                indeterminate={partiallySelected} disabled={loading || !list.length}
                                onCheckedChange={checked => setSelectedIds(checked ? list.map(item => item.id) : [])} />
                        </span>
                        <span>{selectPageLabel}</span>
                    </label>
                    <span className="cs-fluid-scope">
                        <span className={`chat-sidebar-caption ${typeClass('caption')}`}>{t('chat.selectedCount', null, '已选')} {selectedIds.length}</span>
                    </span>
                    <FluidButton
                        size="compact"
                        variant="secondary"
                        className="chat-sidebar-action chat-batch-delete"
                        disabled={!selectedIds.length}
                        onClick={async () => {
                            await onBatchDelete(selectedIds);
                            setSelectedIds([]);
                            setBatchMode(false);
                        }}
                    >
                        {t('chat.batchDelete', null, '批量删除')}
                    </FluidButton>
                </div>
            )}
            <div className="chat-conv-list">
                <ErrorBanner error={error} onRetry={onRetry} />
                {!groups.length && <HistoryEmpty visible={!loading && !error} title={emptyLabel} />}
                {groups.map(group => {
                    const expanded = group.id === expandedGroup;
                    const contentId = groupContentId + '-' + group.id;
                    return (
                        <div className="chat-conv-group" key={group.id}>
                            <button
                                type="button"
                                className="chat-conv-group-toggle"
                                aria-expanded={expanded}
                                aria-controls={contentId}
                                title={group.projectId ? group.title + ' · ' + group.projectId : group.title}
                                onClick={() => onToggleGroup(group.id)}
                            >
                                <IconFolder aria-hidden="true" />
                                <span className="chat-conv-group-name">{group.title}</span>
                                <span className="chat-conv-group-count">{group.total}</span>
                                <IconChevronDown aria-hidden="true" className="chat-conv-group-chevron" />
                            </button>
                            <div id={contentId} className="chat-conv-group-content" hidden={!expanded}>
                                {expanded && groupContents}
                            </div>
                        </div>
                    );
                })}
            </div>
            {expandedGroup && groupTotal > pageSize && (
                <div className="chat-sidebar-pager">
                    <CompactPagination
                        label={t('chat.conversations', null, '会话')}
                        pageCount={Math.ceil(groupTotal / pageSize)}
                        currentPage={page}
                        onPageChange={onPageChange}
                    />
                </div>
            )}
        </div>
    );
}
