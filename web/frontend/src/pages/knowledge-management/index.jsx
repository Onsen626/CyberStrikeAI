import { RecordActions } from '../../components/fluid/RecordActions';
import { useFluidConfirmation } from '../../components/fluid/Confirmation';
import { DisplayBadge } from '../../components/fluid/DisplayBadge';
import { Pencil, Plus, Trash2, X } from '../../components/icons';
import { Button as FluidButton } from '../../components/fluid/Button';
import { RefreshButton } from '../../components/fluid/RefreshButton';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Form, Space } from '@douyinfe/semi-ui';
import { FormFields, FormInput } from '../../components/fluid/forms/TextFields';
import { Select, SelectContent, SelectItem, SelectTrigger } from '../../components/fluid/vendor/base/select';
import { typeClass } from '../../components/fluid/vendor/type-scale';
import './catalog-filters.css';
import { KnowledgeBodyField } from './KnowledgeBodyField';
import { api } from '../../lib/http';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import { useResource } from '../../components/hooks';
import { SearchField } from '../../components/fluid/forms/SearchField';
import { FluidDataTable } from '../../components/fluid/FluidDataTable';
import { FluidDrawer } from '../../components/fluid/Drawer';
import { ErrorBanner, KeyValueList, MarkdownView, PageHeader, SectionCard, StatGrid, toastError, toastSuccess } from '../../components/ui';
import { formatDateTime, formatNumber } from '../../lib/format';

const indexButtonSize = { width: 80, height: 32 };
// Keep the existing action cell footprint on desktop and horizontally scrolled tables.
const rowIconSize = { width: 24, height: 24 };
const rowViewSize = { minWidth: 52, height: 24 };

export default function KnowledgeManagementPage() {
    const t = useT();
    const confirmAction = useFluidConfirmation();
    const { hasPermission } = useAuth();
    const canWrite = hasPermission('knowledge:write');
    const [category, setCategory] = useState('');
    const categoryTrigger = useRef(null);
    const [keyword, setKeyword] = useState('');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [editor, setEditor] = useState(null);
    const [detail, setDetail] = useState(null);
    const [saving, setSaving] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchResult, setSearchResult] = useState(null);

    const list = useResource(
        () => api.get('/knowledge/items', { category: category || undefined, search: keyword || undefined, limit: pageSize, offset: (page - 1) * pageSize }),
        [category, keyword, page, pageSize]
    );
    const stats = useResource(() => api.get('/knowledge/stats'), []);
    const categories = useResource(() => api.get('/knowledge/categories'), []);
    const indexStatus = useResource(() => api.get('/knowledge/index-status'), []);

    const items = Array.isArray(list.data?.items) ? list.data.items : [];
    const total = Number(list.data?.total || 0);
    const categoryOptions = (Array.isArray(categories.data?.categories) ? categories.data.categories : [])
        .map(item => (typeof item === 'string' ? { value: item, label: item } : { value: item.name || item.category, label: item.name || item.category }));

    const refreshAll = useCallback(() => {
        list.reload();
        stats.reload();
        indexStatus.reload();
    }, [list, stats, indexStatus]);

    const save = async () => {
        // Semi renders field-specific errors before rejecting invalid form values.
        const values = await editor.form.validate().catch(() => null);
        if (!values) return;
        setSaving(true);
        try {
            const payload = { category: values.category.trim(), title: values.title.trim(), content: values.content };
            if (editor.item?.id) await api.put(`/knowledge/items/${encodeURIComponent(editor.item.id)}`, payload);
            else await api.post('/knowledge/items', payload);
            toastSuccess(editor.item?.id ? '知识项已更新' : '知识项已创建');
            setEditor(null);
            refreshAll();
        } catch (error) {
            toastError(error, '保存失败');
        } finally {
            setSaving(false);
        }
    };

    const remove = item => confirmAction({
        title: `删除知识项「${item.title}」？`,
        content: '删除后需要重新索引，且不可恢复。',
        onOk: async () => {
            await api.del(`/knowledge/items/${encodeURIComponent(item.id)}`);
            toastSuccess('已删除');
            refreshAll();
        }
    });

    const buildIndex = async full => {
        try {
            await api.post('/knowledge/index', full ? { full: true } : {});
            toastSuccess('索引任务已提交');
            indexStatus.reload();
        } catch (error) {
            toastError(error, '构建索引失败');
        }
    };

    const runSearch = async query => {
        try {
            setSearchResult(await api.post('/knowledge/search', { query, topK: 5 }));
        } catch (error) {
            toastError(error, '检索失败');
        }
    };

    const columns = [
        { title: '标题', dataIndex: 'title', render: (value, record) => <strong style={{
            fontFamily: 'var(--cs-font-sans)', fontSize: 14, lineHeight: '20px', fontWeight: 600, color: 'var(--semi-color-text-0)'
        }}>{value || record.filePath}</strong> },
        { title: '分类', dataIndex: 'category', width: 160, render: value => (value ? <DisplayBadge>{value}</DisplayBadge> : '—') },
        { title: '更新时间', dataIndex: 'updatedAt', width: 180, render: value => formatDateTime(value) },
        {
            title: '操作', width: 150, render: (_, record) => (
                <RecordActions>
                    <FluidButton variant="ghost" size="compact" style={rowViewSize} onClick={() => setDetail(record)}>查看</FluidButton>
                    {canWrite && <FluidButton variant="ghost" size="icon-compact" style={rowIconSize}
                        aria-label={t('common.edit', null, '编辑')} onClick={() => setEditor({ item: record, form: {} })}><Pencil aria-hidden="true" /></FluidButton>}
                    {canWrite && <FluidButton variant="destructive" size="icon-compact" style={rowIconSize}
                        aria-label={t('common.delete', null, '删除')} onClick={() => remove(record)}><Trash2 aria-hidden="true" /></FluidButton>}
                </RecordActions>
            )
        }
    ];

    return (
        <div>
            <PageHeader
                title={t('knowledge.title', null, '知识管理')}
                description="知识条目会参与智能体检索；修改后需要重建索引才能生效。"
                extra={(
                    <Space>
                        {/* Allow repeat clicks while the catalog reads are pending. */}
                        <RefreshButton onClick={refreshAll}>刷新</RefreshButton>
                        {canWrite && <FluidButton variant="secondary" style={indexButtonSize} onClick={() => buildIndex(false)}>构建索引</FluidButton>}
                        {canWrite && <FluidButton variant="secondary" style={indexButtonSize} onClick={() => buildIndex(true)}>全量重建</FluidButton>}
                        {canWrite && <FluidButton variant="primary" leadingIcon={Plus} style={{ width: 104, height: 32 }}
                            onClick={() => setEditor({ item: null, form: {} })}>新增知识</FluidButton>}
                    </Space>
                )}
            />
            <StatGrid
                columns={4}
                metrics={[
                    { id: 'items', label: '知识条目', value: formatNumber(stats.data?.total_items || 0), loading: stats.loading },
                    { id: 'categories', label: '分类数', value: formatNumber(stats.data?.total_categories || 0), loading: stats.loading },
                    { id: 'indexed', label: '已索引', value: formatNumber(indexStatus.data?.indexed_items ?? indexStatus.data?.total_indexed ?? 0), loading: indexStatus.loading },
                    { id: 'pending', label: '待索引', value: formatNumber(indexStatus.data?.pending_items ?? 0), loading: indexStatus.loading }
                ]}
            />
            <SectionCard title="知识条目">
                <ErrorBanner error={list.error} onRetry={() => list.reload()} />
                <FluidDataTable
                    label="知识条目"
                    columns={columns}
                    dataSource={items}
                    rowKey="id"
                    loading={list.loading}
                    pagination={{
                        currentPage: page,
                        pageSize,
                        total,
                        summary: count => `${t('knowledge.totalItems', null, '总知识项')}：${formatNumber(count)}`,
                        onPageChange: setPage,
                        onPageSizeChange: size => { setPageSize(size); setPage(1); }
                    }}
                    toolbar={(
                        <Space wrap className="knowledge-catalog-filters">
                            <SearchField width={220} value={keyword} onChange={event => { setKeyword(event.target.value); setPage(1); }}
                                aria-label="搜索标题或内容" placeholder="搜索标题或内容" />
                            <div className="knowledge-catalog-category">
                                <span className="cs-fluid-scope">
                                    <Select value={category} onValueChange={value => { setCategory(value || ''); setPage(1); }}>
                                        <SelectTrigger ref={categoryTrigger} aria-label="全部分类" placeholder="全部分类"
                                            className={category ? 'knowledge-catalog-selected' : ''} />
                                        <SelectContent className="knowledge-catalog-menu">
                                            {categoryOptions.map(option => (
                                                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {category && <FluidButton variant="ghost" size="icon-compact" aria-label="清除分类"
                                        className="knowledge-catalog-clear"
                                        onClick={() => { setCategory(''); setPage(1); categoryTrigger.current?.focus(); }}>
                                        <X size={14} aria-hidden="true" />
                                    </FluidButton>}
                                </span>
                            </div>
                            <FluidButton variant="secondary" style={{ width: 80, height: 32 }} onClick={() => setSearchOpen(true)}>检索测试</FluidButton>
                        </Space>
                    )}
                />
            </SectionCard>

            <FluidDrawer
                title={editor?.item ? '编辑知识项' : '新增知识项'}
                visible={Boolean(editor)}
                key={editor?.item?.id || 'new'}
                onCancel={() => setEditor(null)}
                onOk={save}
                confirmLoading={saving}
                width={760}
            >
                <Form
                    getFormApi={form => setEditor(current => (current ? { ...current, form } : current))}
                    initValues={editor?.item ? { category: editor.item.category, title: editor.item.title, content: editor.item.content } : {}}
                >
                    <FormFields>
                        <FormInput required field="category" label="分类" rules={[{ required: true, message: '请输入分类' }]} placeholder="例如 sql_injection" />
                        <FormInput required field="title" label="标题" rules={[{ required: true, message: '请输入标题' }]} />
                    </FormFields>
                    <KnowledgeBodyField field="content" label="内容（Markdown）" rules={[{ required: true, message: '请输入内容' }]} />
                </Form>
            </FluidDrawer>

            <FluidDrawer footer={null} title={detail?.title || '知识项'} visible={Boolean(detail)} onCancel={() => setDetail(null)} width={640}>
                {detail && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <KeyValueList items={[
                            { label: '分类', value: detail.category },
                            { label: '文件路径', value: detail.filePath },
                            { label: '创建时间', value: formatDateTime(detail.createdAt) },
                            { label: '更新时间', value: formatDateTime(detail.updatedAt) }
                        ]} />
                        <MarkdownView content={detail.content || '（内容需要打开原文查看）'} />
                    </div>
                )}
            </FluidDrawer>

            <FluidDrawer title="知识检索测试" visible={searchOpen} onCancel={() => { setSearchOpen(false); setSearchResult(null); }} footer={null} width={720}>
                <Form className="knowledge-query-form" onSubmit={({ query }) => runSearch(query)}>
                    <FormFields>
                        <FormInput field="query" label="检索语句" rules={[{ required: true, message: '请输入检索语句' }]} />
                    </FormFields>
                    <FluidButton type="submit" variant="primary" style={{ width: 52, height: 32 }}>检索</FluidButton>
                </Form>
                {searchResult && (
                    <div className="cs-fluid-scope">
                        {searchResult.results?.length ? (
                            <ol role="list" aria-label="检索结果" className="knowledge-query-results">
                                {searchResult.results.map((hit, index) => (
                                    <li key={hit.id || index}>
                                        <div className="knowledge-query-heading">
                                            <DisplayBadge tone="blue">#{index + 1}</DisplayBadge>
                                            <strong className={typeClass('subtitle')}>{hit.item?.title || hit.title || hit.id}</strong>
                                            {hit.score !== undefined && <span className={typeClass('subtitle')}>相似度 {Number(hit.score).toFixed(3)}</span>}
                                        </div>
                                        <div style={{ marginTop: 8 }}>
                                            <MarkdownView content={String(hit.content || hit.item?.content || '').slice(0, 600)} />
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        ) : <p className={typeClass('subtitle') + ' knowledge-query-empty'}>没有命中结果</p>}
                    </div>
                )}
            </FluidDrawer>
        </div>
    );
}
