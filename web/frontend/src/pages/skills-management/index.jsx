import { FluidDrawer } from '../../components/fluid/Drawer';
import { SearchField } from '../../components/fluid/forms/SearchField';
import { FluidDataTable } from '../../components/fluid/FluidDataTable';
import { OverflowText } from '../../components/fluid/OverflowText';
import { typeClass } from '../../components/fluid/vendor/type-scale';
import { useEffect, useId, useState } from 'react';
import { Plus, Trash2 } from '../../components/icons';
import { Button as FluidButton } from '../../components/fluid/Button';
import { RefreshButton } from '../../components/fluid/RefreshButton';
import { useFluidConfirmation } from '../../components/fluid/Confirmation';
import { FormFields, FormInput, FormTextarea, Textarea } from '../../components/fluid/forms/TextFields';
import { Form } from '@douyinfe/semi-ui';
import { api } from '../../lib/http';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import { useDebounced, useResource } from '../../components/hooks';
import { ErrorBanner, KeyValueList, MarkdownView, PageHeader, SectionCard, toastError, toastSuccess } from '../../components/ui';
import { formatBytes, formatDateTime } from '../../lib/format';

import './page.css';

export default function SkillsManagementPage() {
    const t = useT();
    const confirmAction = useFluidConfirmation();
    const { hasPermission } = useAuth();
    const canWrite = hasPermission('skills:write');
    const canDelete = hasPermission('skills:delete');
    const [search, setSearch] = useState('');
    const debounced = useDebounced(search, 300);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [detail, setDetail] = useState(null);
    const [editorOpen, setEditorOpen] = useState(false);
    const editorFormId = useId();
    const [saving, setSaving] = useState(false);

    const skills = useResource(
        () => api.get('/skills', { search: debounced || undefined, limit: pageSize, offset: (page - 1) * pageSize }),
        [debounced, page, pageSize]
    );
    const rows = Array.isArray(skills.data?.skills) ? skills.data.skills : [];
    const total = Number(skills.data?.total || 0);

    const save = async values => {
        if (saving) return;
        setSaving(true);
        try {
            await api.post('/skills', {
                name: values.name.trim(),
                description: values.description.trim(),
                content: values.content
            });
            toastSuccess('技能已创建');
            setEditorOpen(false);
            skills.reload();
        } catch (error) {
            toastError(error, '创建技能失败');
        } finally {
            setSaving(false);
        }
    };

    const remove = row => confirmAction({
        mode: 'document-catalog',
        okText: '确定',
        cancelText: '取消',
        title: `删除技能「${row.name}」？`,
        content: '该技能目录及其全部文件会被移除。',
        onOk: async () => {
            await api.del(`/skills/${encodeURIComponent(row.id || row.name)}`);
            toastSuccess('已删除');
            skills.reload();
        }
    });

    const columns = [
        {
            title: '技能', dataIndex: 'name', render: (value, record) => (
                <div className="cs-skill-summary">
                    <strong className={`cs-skill-label ${typeClass('subtitle')}`}>{value || record.id}</strong>
                    {record.description && <OverflowText className={`cs-skill-muted cs-skill-summary-description ${typeClass('subtitle')}`}
                        tooltipClassName="cs-skill-summary-tooltip">{record.description}</OverflowText>}
                </div>
            )
        },
        { title: '版本', dataIndex: 'version', width: 100, render: value => value || '—' },
        { title: '文件', dataIndex: 'file_count', width: 80, render: value => String(value ?? '—') },
        { title: '大小', dataIndex: 'file_size', width: 100, render: value => formatBytes(value) },
        { title: '更新时间', dataIndex: 'mod_time', width: 170, render: value => (value ? formatDateTime(value) : '—') },
        {
            title: '操作', width: 140, render: (_, record) => (
                <div className="cs-skill-actions">
                    <FluidButton size="compact" variant="ghost" style={{ minWidth: 52, height: 24 }} onClick={() => setDetail(record)}>详情</FluidButton>
                    {canDelete && <FluidButton size="icon-compact" variant="destructive" style={{ width: 24, height: 24 }}
                        aria-label={t('common.delete', null, '删除')} onClick={() => remove(record)}>
                        <Trash2 aria-hidden="true" />
                    </FluidButton>}
                </div>
            )
        }
    ];

    return (
        <div>
            <PageHeader
                title={t('skills.managementTitle', null, '技能管理')}
                description="技能以目录形式存放在技能根目录，SKILL.md 描述触发条件与用法。"
                extra={(
                    <div className="cs-skill-actions">
                        <RefreshButton busy={skills.loading} onClick={() => skills.reload()}>刷新</RefreshButton>
                        {canWrite && <FluidButton leadingIcon={Plus} onClick={() => setEditorOpen(true)}>新建技能</FluidButton>}
                    </div>
                )}
            />
            <SectionCard title={`技能（${total}）`}>
                <ErrorBanner error={skills.error} onRetry={() => skills.reload()} />
                <FluidDataTable label="技能列表"
                    columns={columns}
                    dataSource={rows}
                    rowKey={record => record.id || record.name}
                    loading={skills.loading}
                    pagination={{
                        currentPage: page,
                        pageSize,
                        total,
                        onPageChange: setPage,
                        onPageSizeChange: size => { setPageSize(size); setPage(1); }
                    }}
                    toolbar={<SearchField width={280} value={search} onChange={event => { setSearch(event.currentTarget.value); setPage(1); }} placeholder="搜索技能名称或描述" />}
                />
            </SectionCard>

            <FluidDrawer title="新建技能" visible={editorOpen} onCancel={() => setEditorOpen(false)} formId={editorFormId} confirmLoading={saving} width={720}>
                {editorOpen && (
                    <Form id={editorFormId} onSubmit={save}>
                        <FormFields>
                            <FormInput field="name" required label="目录名" placeholder="小写字母、数字、连字符" rules={[{ required: true, message: '请输入目录名' }, { pattern: /^[a-z0-9-]+$/, message: '只允许小写字母、数字与连字符' }]} />
                            <FormInput field="description" required label="描述" rules={[{ required: true, message: '请输入描述' }]} />
                            <FormTextarea field="content" required label="SKILL.md 正文" rules={[{ required: true, message: '请输入正文' }]} minRows={10} maxRows={24} />
                        </FormFields>
                    </Form>
                )}
            </FluidDrawer>

            <SkillDetail skill={detail} onClose={() => setDetail(null)} canWrite={canWrite} />
        </div>
    );
}

function SkillDetail({ skill, onClose, canWrite }) {
    const [files, setFiles] = useState([]);
    const [activeFile, setActiveFile] = useState('');
    const [content, setContent] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!skill) return;
        setFiles([]);
        setActiveFile('');
        setContent('');
        api.get(`/skills/${encodeURIComponent(skill.id || skill.name)}/files`)
            .then(payload => setFiles(Array.isArray(payload?.files) ? payload.files : []))
            .catch(() => setFiles([]));
    }, [skill]);

    const openFile = async path => {
        setLoading(true);
        try {
            const payload = await api.get(`/skills/${encodeURIComponent(skill.id || skill.name)}/file`, { path });
            setActiveFile(path);
            setContent(payload?.content || '');
        } catch (error) {
            toastError(error, '读取文件失败');
        } finally {
            setLoading(false);
        }
    };

    const saveFile = async () => {
        setSaving(true);
        try {
            await api.put(`/skills/${encodeURIComponent(skill.id || skill.name)}/file`, { path: activeFile, content });
            toastSuccess('文件已保存');
        } catch (error) {
            toastError(error, '保存文件失败');
        } finally {
            setSaving(false);
        }
    };

    const fileList = files.map(item => (typeof item === 'string' ? item : item.path || item.name));

    return (
        <FluidDrawer title={skill?.name || '技能详情'} visible={Boolean(skill)} onCancel={onClose} width={860}>
            {skill && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <KeyValueList items={[
                        { label: '目录名', value: skill.id || skill.dir_name },
                        { label: '版本', value: skill.version || '—' },
                        { label: '路径', value: skill.path },
                        { label: '文件数', value: skill.file_count },
                        { label: '触发词', value: Array.isArray(skill.triggers) ? skill.triggers.join('、') : '—' },
                        { label: '标签', value: Array.isArray(skill.tags) ? skill.tags.join('、') : '—' }
                    ]} />
                    <span className={`cs-skill-muted ${typeClass('subtitle')}`}>{skill.description}</span>
                    <div style={{ display: 'grid', gridTemplateColumns: '220px minmax(0, 1fr)', gap: 12 }}>
                        <div className="cs-skill-files">
                            {fileList.length ? (
                                <ul className="cs-skill-file-list" role="list">
                                    {fileList.map(item => (
                                        <li key={item}>
                                            <span className="cs-skill-file-action">
                                                <FluidButton
                                                    size="compact"
                                                    variant="ghost"
                                                    aria-pressed={item === activeFile}
                                                    onClick={() => openFile(item)}
                                                    className="cs-skill-file-button"
                                                    title={item}
                                                    active={item === activeFile}
                                                >
                                                    <span className="cs-skill-file-label">{item}</span>
                                                </FluidButton>
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : <div className={`cs-skill-file-empty ${typeClass('subtitle')}`}>暂无文件</div>}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <div className="cs-skill-actions">
                                <strong className={`cs-skill-label ${typeClass('subtitle')}`}>{activeFile || '选择左侧文件查看内容'}</strong>
                                {canWrite && activeFile && <FluidButton size="compact" loading={saving} onClick={saveFile}>保存</FluidButton>}
                            </div>
                            {activeFile
                                ? <Textarea aria-label={activeFile} value={content} onChange={event => setContent(event.currentTarget.value)} minRows={20} maxRows={30} disabled={!canWrite} />
                                : <MarkdownView content={skill.description || '—'} />}
                            {loading && <span className={`cs-skill-muted ${typeClass('subtitle')}`}>读取中…</span>}
                        </div>
                    </div>
                </div>
            )}
        </FluidDrawer>
    );
}
