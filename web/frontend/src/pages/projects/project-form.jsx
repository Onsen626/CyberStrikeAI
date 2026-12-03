import { Input, Textarea } from '../../components/fluid/forms/TextFields';
import { FluidDrawer } from '../../components/fluid/Drawer';
import { typeClass } from '../../components/fluid/vendor/type-scale';
import { useEffect, useId, useState } from 'react';
import { Form, withField } from '@douyinfe/semi-ui';
import { api } from '../../lib/http';
import { useT } from '../../lib/i18n';
import { ErrorBanner, toastSuccess } from '../../components/ui';
import './project-form.css';

const MAX_NAME = 120;
const MAX_DESCRIPTION = 4000;

// Keep Semi's original field IDs, extra text and validation bindings.
const ProjectText = withField(function ProjectText({ value = '', onChange, validateStatus, maxCount, ...props }) {
    const change = event => onChange(event.currentTarget.value, event);
    if (!maxCount) return <Input {...props} value={value} onChange={change} />;
    const counterId = `${props.id}-count`;
    const describedBy = [props['aria-describedby'], counterId].filter(Boolean).join(' ');
    return (
        <>
            <Textarea {...props} className="project-form-description" value={value} onChange={change} aria-describedby={describedBy} />
            <label id={counterId} htmlFor={props.id} className="project-form-counter" data-exceeded={value.length > maxCount}>
                {value.length}/{maxCount}
            </label>
        </>
    );
});

export default function ProjectFormModal({ visible, project, onCancel, onSaved }) {
    const t = useT();
    const formId = useId();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const editing = Boolean(project?.id);

    useEffect(() => { setError(null); }, [visible, project?.id]);

    const submit = async values => {
        if (saving) return;
        setSaving(true);
        setError(null);
        try {
            const body = { name: values.name.trim(), description: (values.description || '').slice(0, MAX_DESCRIPTION) };
            const saved = editing
                ? await api.put(`/projects/${project.id}`, body)
                : await api.post('/projects', body);
            toastSuccess(editing ? t('projects.saved', null, '已保存') : t('projects.createProject', null, '创建项目'));
            onSaved?.(saved);
        } catch (err) {
            setError(err);
        } finally {
            setSaving(false);
        }
    };

    return (
        <FluidDrawer
            visible={visible}
            width={560}
            closable={!saving}
            closeOnEsc={!saving}
            onCancel={onCancel}
            cancelButtonProps={{ disabled: saving }}
            title={editing ? t('projects.modalEditTitle', null, '编辑项目') : t('projects.modalNewTitle', null, '新建项目')}
            formId={formId}
            okText={editing ? t('projects.saveChanges', null, '保存修改') : t('projects.createProject', null, '创建项目')}
            confirmLoading={saving}
        >
            <span className={`project-form-subtitle ${typeClass('caption')}`}>
                {editing
                    ? t('projects.modalEditSubtitle', null, '修改项目名称与描述')
                    : t('projects.modalNewSubtitle', null, '创建后可绑定对话，跨会话共享事实黑板')}
            </span>
            <Form id={formId} key={`${visible}-${project?.id || 'new'}`} onSubmit={submit}
                initValues={{ name: project?.name || '', description: project?.description || '' }}>
                <ProjectText id={`${formId}-name`} field="name" maxLength={MAX_NAME}
                    label={t('projects.projectName', null, '项目名称')}
                    placeholder={t('projects.projectNamePlaceholder', null, '例如：某客户 Web 渗透')}
                    rules={[{ required: true, whitespace: true, message: t('projects.enterProjectName', null, '请输入项目名称') }]} />
                <ProjectText id={`${formId}-description`} field="description" rows={4} maxCount={MAX_DESCRIPTION}
                    label={t('projects.projectDescription', null, '项目描述')}
                    placeholder={t('projects.projectDescriptionPlaceholder', null, '客户/任务备注、协作说明…')}
                    extraText={t('projects.descriptionLengthHint', null, '仅供团队成员查阅，Agent 不会读取；需让 Agent 知晓的内容请写入事实黑板')} />
                <ErrorBanner error={error} />
            </Form>
        </FluidDrawer>
    );
}
