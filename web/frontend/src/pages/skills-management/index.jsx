import { FluidDrawer } from '../../components/fluid/Drawer';
import { SearchField } from '../../components/fluid/forms/SearchField';
import { FluidDataTable } from '../../components/fluid/FluidDataTable';
import { useEffect, useId, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { Button as FluidButton } from '../../components/fluid/Button';
import { FormFields, FormInput, FormTextarea, Textarea } from '../../components/fluid/forms/TextFields';
import { Button, Form, List, Space, Typography } from '@douyinfe/semi-ui';
import { IconDelete } from '@douyinfe/semi-icons';
import { api } from '../../lib/http';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import { useDebounced, useResource } from '../../components/hooks';
import { ErrorBanner, KeyValueList, MarkdownView, PageHeader, SectionCard, confirmAction, toastError, toastSuccess } from '../../components/ui';
import { formatBytes, formatDateTime } from '../../lib/format';

import './page.css';

const { Text } = Typography;

export default function SkillsManagementPage() {
    const t = useT();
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
                <Space vertical spacing={0} align="start">
                    <Text strong>{value || record.id}</Text>
                    <Text type="tertiary" ellipsis={{ showTooltip: true }} style={{ maxWidth: 420 }}>{record.description}</Text>
                </Space>
            )
        },
        { title: '版本', dataIndex: 'version', width: 100, render: value => value || '—' },
        { title: '文件', dataIndex: 'file_count', width: 80, render: value => String(value ?? '—') },
        { title: '大小', dataIndex: 'file_size', width: 100, render: value => formatBytes(value) },
        { title: '更新时间', dataIndex: 'mod_time', width: 170, render: value => (value ? formatDateTime(value) : '—') },
        {
            title: '操作', width: 140, render: (_, record) => (
                <Space>
                    <Button size="small" theme="borderless" onClick={() => setDetail(record)}>详情</Button>
                    {canDelete && <Button size="small" theme="borderless" type="danger" icon={<IconDelete />} onClick={() => remove(record)} />}
                </Space>
            )
        }
    ];

    return (
        <div>
            <PageHeader
                title={t('skills.managementTitle', null, '技能管理')}
                description="技能以目录形式存放在技能根目录，SKILL.md 描述触发条件与用法。"
                extra={(
                    <Space>
                        <FluidButton variant="secondary" leadingIcon={RefreshCw} onClick={() => skills.reload()} loading={skills.loading}>刷新</FluidButton>
                        {canWrite && <FluidButton leadingIcon={Plus} onClick={() => setEditorOpen(true)}>新建技能</FluidButton>}
                    </Space>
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
                    <Text type="tertiary">{skill.description}</Text>
                    <div style={{ display: 'grid', gridTemplateColumns: '220px minmax(0, 1fr)', gap: 12 }}>
                        <div style={{ border: '1px solid var(--semi-color-border)', borderRadius: 8, maxHeight: 420, overflow: 'auto' }}>
                            <List
                                dataSource={fileList}
                                renderItem={item => (
                                    <List.Item
                                        main={(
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
                                        )}
                                    />
                                )}
                                emptyContent="暂无文件"
                            />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <Space>
                                <Text strong>{activeFile || '选择左侧文件查看内容'}</Text>
                                {canWrite && activeFile && <FluidButton size="compact" loading={saving} onClick={saveFile}>保存</FluidButton>}
                            </Space>
                            {activeFile
                                ? <Textarea aria-label={activeFile} value={content} onChange={event => setContent(event.currentTarget.value)} minRows={20} maxRows={30} disabled={!canWrite} />
                                : <MarkdownView content={skill.description || '—'} />}
                            {loading && <Text type="tertiary">读取中…</Text>}
                        </div>
                    </div>
                </div>
            )}
        </FluidDrawer>
    );
}
