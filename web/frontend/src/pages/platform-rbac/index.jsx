import { RecordActions } from '../../components/fluid/RecordActions';
import { useId, useMemo, useState } from 'react';
import {
    Checkbox, Form, Input, Typography, withField
} from '@douyinfe/semi-ui';
import { IconDelete, IconEdit, IconPlus, IconRefresh } from '../../components/icons';
import { api } from '../../lib/http';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import { useResource } from '../../components/hooks';
import {
    ErrorBanner, PageHeader, SectionCard, toastError, toastSuccess
} from '../../components/ui';

import { useFluidConfirmation } from '../../components/fluid/Confirmation';
import { Input as FluidInput } from '../../components/fluid/forms/TextFields';
import { Button as FluidButton } from '../../components/fluid/Button';
import { DisplayBadge } from '../../components/fluid/DisplayBadge';
import './record-lists.css';
import { Tabs, TabsItem, TabsPanel } from '../../components/fluid/vendor/base/tabs';
import { FluidDrawer } from '../../components/fluid/Drawer';
import { useDrawerForm } from './useDrawerForm';
import { FluidDataTable } from '../../components/fluid/FluidDataTable';
import ResourceGrant from './ResourceGrant';
import { formatDateTime } from '../../lib/format';

const { Text } = Typography;

// Retain the Semi field IDs and validation; only render the input with Fluid.
const RoleTextInput = withField(function RoleTextControl({ value, onChange, validateStatus, ...props }) {
    return <FluidInput
        {...props}
        value={value ?? ''}
        onChange={event => onChange(event.currentTarget.value, event)}
        style={{ width: '100%', height: 32, boxSizing: 'border-box' }}
    />;
}, { maintainCursor: true });

function PermissionPicker({ value = [], options, onChange }) {
    const groups = useMemo(() => {
        const map = new Map();
        options.forEach(key => {
            const [resource] = key.split(':');
            if (!map.has(resource)) map.set(resource, []);
            map.get(resource).push(key);
        });
        return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    }, [options]);
    return (
        <div style={{ maxHeight: 320, overflow: 'auto', border: '1px solid var(--semi-color-border)', borderRadius: 8, padding: 12 }}>
            {groups.map(([resource, keys]) => (
                <div key={resource} style={{ marginBottom: 10 }}>
                    <Text type="tertiary" style={{ fontSize: 12, textTransform: 'uppercase' }}>{resource}</Text>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                        {keys.map(key => (
                            <Checkbox
                                key={key}
                                checked={value.includes(key)}
                                onChange={event => {
                                    const next = new Set(value);
                                    if (event.target.checked) next.add(key);
                                    else next.delete(key);
                                    onChange([...next]);
                                }}
                            >
                                {key.split(':')[1]}
                            </Checkbox>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

export default function PlatformRbacPage() {
    const confirmAction = useFluidConfirmation();
    const t = useT();
    const { hasPermission } = useAuth();
    const canWrite = hasPermission('rbac:write');
    const [tab, setTab] = useState(0);
    const tabsId = useId();
    const [roleEditor, setRoleEditor] = useState(null);
    const [userEditor, setUserEditor] = useState(null);
    const [grantOpen, setGrantOpen] = useState(false);
    const roleForm = useDrawerForm();
    const userForm = useDrawerForm();
    const [saving, setSaving] = useState(false);
    const UserIdentityInput = userEditor?.user ? RoleTextInput : Form.Input;

    const metadata = useResource(() => api.get('/rbac/metadata'), []);
    const roles = useResource(() => api.get('/rbac/roles'), []);
    const users = useResource(() => api.get('/rbac/users'), []);
    const assignments = useResource(() => api.get('/rbac/resource-assignments'), []);

    const permissionKeys = metadata.data?.permissions ? Object.keys(metadata.data.permissions) : [];
    const roleRows = Array.isArray(roles.data?.roles) ? roles.data.roles : [];
    const userRows = Array.isArray(users.data?.users) ? users.data.users : [];
    const assignmentRows = Array.isArray(assignments.data?.assignments) ? assignments.data.assignments : [];
    const roleOptions = roleRows.map(role => ({ value: role.id, label: role.name }));

    const roleNames = new Map(roleRows.map(role => [role.id, role.name]));
    const userNames = new Map(userRows.map(user => [user.id, user.display_name || user.username]));

    const saveRole = async () => {
        let values;
        try {
            values = await roleEditor.form.validate();
        } catch (error) {
            // Semi displays the field errors before rejecting validation.
            if (error instanceof Error) toastError(error, '保存角色失败');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                name: values.name.trim(),
                description: values.description || '',
                scope: values.scope || '',
                permissions: roleEditor.permissions || []
            };
            if (roleEditor.role?.id) await api.put(`/rbac/roles/${encodeURIComponent(roleEditor.role.id)}`, payload);
            else await api.post('/rbac/roles', payload);
            toastSuccess('角色已保存');
            setRoleEditor(null);
            roles.reload();
            metadata.reload();
        } catch (error) {
            toastError(error, '保存角色失败');
        } finally {
            setSaving(false);
        }
    };

    const saveUser = async () => {
        const values = await userEditor.form.validate();
        setSaving(true);
        try {
            const payload = {
                display_name: values.display_name || '',
                enabled: values.enabled !== false,
                roles: values.roles || []
            };
            if (userEditor.user?.id) {
                if (values.password) payload.password = values.password;
                await api.put(`/rbac/users/${encodeURIComponent(userEditor.user.id)}`, payload);
            } else {
                await api.post('/rbac/users', { ...payload, username: values.username.trim(), password: values.password });
            }
            toastSuccess('用户已保存');
            setUserEditor(null);
            users.reload();
        } catch (error) {
            toastError(error, '保存用户失败');
        } finally {
            setSaving(false);
        }
    };

    const removeRole = role => confirmAction({
        title: `删除角色「${role.name}」？`,
        onOk: async () => {
            await api.del(`/rbac/roles/${encodeURIComponent(role.id)}`);
            toastSuccess('已删除');
            roles.reload();
        }
    });

    const removeUser = user => confirmAction({
        title: `删除用户「${user.username}」？`,
        onOk: async () => {
            await api.del(`/rbac/users/${encodeURIComponent(user.id)}`);
            toastSuccess('已删除');
            users.reload();
        }
    });

    const removeAssignment = row => confirmAction({
        title: '删除该资源授权？',
        content: `${row.resourceType || ''} ${row.resourceId || ''}`,
        onOk: async () => {
            await api.del(`/rbac/resource-assignments/${encodeURIComponent(row.id)}`);
            toastSuccess('已删除');
            assignments.reload();
        }
    });

    return (
        <div>
            <PageHeader
                title={t('auth.rbacTitle', null, '平台权限')}
                description="平台账号、角色与资源授权；角色决定接口权限键，资源授权决定可见数据范围。"
                extra={<FluidButton variant="secondary" className="rbac-page-refresh" onClick={() => { roles.reload(); users.reload(); assignments.reload(); metadata.reload(); }}><span className="rbac-action-label"><IconRefresh />刷新</span></FluidButton>}
            />
            <div className="cs-fluid-scope">
                <Tabs className="rbac-list-tabs" selectedIndex={tab} onSelect={setTab} idPrefix={tabsId}>
                    <TabsItem index={0} label={`角色权限（${roleRows.length}）`} />
                    <TabsItem index={1} label={`平台用户（${userRows.length}）`} />
                    <TabsItem index={2} label={`资源授权（${assignmentRows.length}）`} />
                </Tabs>
            </div>
            <div className="rbac-list-panels">
                <TabsPanel keepMounted index={0} selectedIndex={tab} idPrefix={tabsId} tabIndex={0}>
                    <SectionCard
                        extra={canWrite && <FluidButton className="rbac-record-create" onClick={() => setRoleEditor({ role: null, permissions: [], form: {} })}><span className="rbac-action-label"><IconPlus />新建角色</span></FluidButton>}
                    >
                        <ErrorBanner error={roles.error} onRetry={() => roles.reload()} />
                        <FluidDataTable
                            label="角色权限"
                            columns={[
                                { title: '角色', dataIndex: 'name', render: (value, record) => <span className="rbac-record-caption"><strong className="rbac-record-name">{value}</strong><span className="rbac-record-description">{record.description || '—'}</span></span> },
                                { title: '数据范围', dataIndex: 'scope', width: 130, render: value => (value ? <DisplayBadge className="rbac-record-badge">{value}</DisplayBadge> : '—') },
                                { title: '权限数', dataIndex: 'permissions', width: 100, render: value => (Array.isArray(value) ? value.length : 0) },
                                { title: '系统内置', dataIndex: 'is_system', width: 100, render: value => (value ? <DisplayBadge className="rbac-record-badge" tone="blue">是</DisplayBadge> : '否') },
                                {
                                    title: '操作', width: 160, render: (_, record) => (
                                        <RecordActions>
                                            {canWrite && !record.is_system && <FluidButton variant="ghost" size="compact" className="rbac-record-edit" onClick={() => setRoleEditor({ role: record, permissions: record.permissions || [], form: {} })}><span className="rbac-action-label"><IconEdit />编辑</span></FluidButton>}
                                            {canWrite && !record.is_system && <FluidButton variant="ghost" size="icon-compact" className="rbac-record-delete" aria-label={t('common.delete', null, '删除')} onClick={() => removeRole(record)}><IconDelete /></FluidButton>}
                                        </RecordActions>
                                    )
                                }
                            ]}
                            dataSource={roleRows}
                            rowKey="id"
                            loading={roles.loading}
                            pagination={{ client: true, pageSize: 20 }}
                        />
                    </SectionCard>
                </TabsPanel>
                <TabsPanel keepMounted index={1} selectedIndex={tab} idPrefix={tabsId} tabIndex={0}>
                    <SectionCard extra={canWrite && <FluidButton className="rbac-record-create" onClick={() => setUserEditor({ user: null, form: {} })}><span className="rbac-action-label"><IconPlus />新建用户</span></FluidButton>}>
                        <ErrorBanner error={users.error} onRetry={() => users.reload()} />
                        <FluidDataTable
                            label="平台用户"
                            columns={[
                                { title: '用户名', dataIndex: 'username', render: (value, record) => <span className="rbac-record-caption"><strong className="rbac-record-name">{value}</strong><span className="rbac-record-description">{record.display_name || '—'}</span></span> },
                                { title: '角色', dataIndex: 'roles', width: 260, render: value => (Array.isArray(value) && value.length ? <span className="rbac-record-groups">{value.map(role => <DisplayBadge className="rbac-record-badge" key={role}>{roleNames.get(role) || role}</DisplayBadge>)}</span> : '—') },
                                { title: '状态', dataIndex: 'enabled', width: 100, render: value => (value === false ? <DisplayBadge className="rbac-record-badge" tone="gray">停用</DisplayBadge> : <DisplayBadge className="rbac-record-badge" tone="green">启用</DisplayBadge>) },
                                {
                                    title: '操作', width: 160, render: (_, record) => (
                                        <RecordActions>
                                            {canWrite && <FluidButton variant="ghost" size="compact" className="rbac-record-edit" onClick={() => setUserEditor({ user: record, form: {} })}><span className="rbac-action-label"><IconEdit />编辑</span></FluidButton>}
                                            {canWrite && <FluidButton variant="ghost" size="icon-compact" className="rbac-record-delete" aria-label={t('common.delete', null, '删除')} onClick={() => removeUser(record)}><IconDelete /></FluidButton>}
                                        </RecordActions>
                                    )
                                }
                            ]}
                            dataSource={userRows}
                            rowKey="id"
                            loading={users.loading}
                            pagination={{ client: true, pageSize: 20 }}
                        />
                    </SectionCard>
                </TabsPanel>
                <TabsPanel keepMounted index={2} selectedIndex={tab} idPrefix={tabsId} tabIndex={0}>
                    <SectionCard extra={canWrite && <FluidButton className="rbac-record-create" onClick={() => setGrantOpen(true)}><span className="rbac-action-label"><IconPlus />新增资源授权</span></FluidButton>}>
                        <ErrorBanner error={assignments.error} onRetry={() => assignments.reload()} />
                        <FluidDataTable
                            label="资源授权"
                            columns={[
                                { title: '资源类型', dataIndex: 'resourceType', width: 140, render: value => value || '—' },
                                { title: '资源', dataIndex: 'resourceId', render: (value, record) => record.resourceLabel || value || '—' },
                                { title: '用户', dataIndex: 'userId', render: value => userNames.get(value) || value || '—' },
                                { title: '创建时间', dataIndex: 'createdAt', width: 180, render: value => formatDateTime(value) },
                                {
                                    title: '操作', width: 100, render: (_, record) => (
                                        canWrite && <FluidButton variant="ghost" size="icon-compact" className="rbac-record-delete" aria-label={t('common.delete', null, '删除')} onClick={() => removeAssignment(record)}><IconDelete /></FluidButton>
                                    )
                                }
                            ]}
                            dataSource={assignmentRows}
                            rowKey="id"
                            loading={assignments.loading}
                            pagination={{ client: true, pageSize: 20 }}
                        />
                    </SectionCard>
                </TabsPanel>
            </div>

            {canWrite && grantOpen && (
                <ResourceGrant users={userRows} onCancel={() => setGrantOpen(false)} onSaved={() => {
                    setGrantOpen(false);
                    assignments.reload();
                }} />
            )}

            <FluidDrawer
                title={roleEditor?.role ? '编辑角色' : '新建角色'}
                visible={Boolean(roleEditor)}
                key={roleEditor?.role?.id || 'new-rbac-role'}
                onCancel={() => setRoleEditor(null)}
                onOk={saveRole}
                confirmLoading={saving}
                width={820}
            >
                {roleEditor && (
                    <Form
                        id={roleForm.formId}
                        getFormApi={form => setRoleEditor(current => (current ? { ...current, form } : current))}
                        initValues={roleEditor.role ? {
                            name: roleEditor.role.name,
                            description: roleEditor.role.description,
                            scope: roleEditor.role.scope
                        } : {}}
                    >
                        <RoleTextInput field="name" label="角色名称" rules={[{ required: true, message: '请输入角色名称' }]} />
                        <RoleTextInput field="description" label="描述" />
                        <Form.Select
                            field="scope"
                            getPopupContainer={roleForm.getPopupContainer}
                            label="数据范围"
                            optionList={(metadata.data?.scopes || ['all', 'assigned', 'own']).map(item => ({ value: item, label: item }))}
                        />
                        <Form.Slot label="权限">
                            <PermissionPicker
                                value={roleEditor.permissions}
                                options={permissionKeys}
                                onChange={next => setRoleEditor(current => ({ ...current, permissions: next }))}
                            />
                        </Form.Slot>
                    </Form>
                )}
            </FluidDrawer>

            <FluidDrawer
                title={userEditor?.user ? '编辑用户' : '新建用户'}
                visible={Boolean(userEditor)}
                key={userEditor?.user?.id || 'new-rbac-user'}
                onCancel={() => setUserEditor(null)}
                onOk={saveUser}
                confirmLoading={saving}
                width={620}
            >
                {userEditor && (
                    <Form
                        id={userForm.formId}
                        getFormApi={form => setUserEditor(current => (current ? { ...current, form } : current))}
                        initValues={userEditor.user ? {
                            username: userEditor.user.username,
                            display_name: userEditor.user.display_name,
                            enabled: userEditor.user.enabled !== false,
                            roles: userEditor.user.roles || []
                        } : { enabled: true, roles: [] }}
                    >
                        <UserIdentityInput field="username" label="用户名" disabled={Boolean(userEditor.user)} rules={[{ required: true, message: '请输入用户名' }]} />
                        <UserIdentityInput field="display_name" label="显示名称" />
                        <Form.Input field="password" label={userEditor.user ? '重置密码（留空不修改）' : '密码'} mode="password" rules={userEditor.user ? [] : [{ required: true, min: 8, message: '至少 8 位' }]} />
                        <Form.Select getPopupContainer={userForm.getPopupContainer} field="roles" label="角色" multiple optionList={roleOptions} />
                        <Form.Slot label="启用"><Form.Switch field="enabled" /></Form.Slot>
                    </Form>
                )}
            </FluidDrawer>
        </div>
    );
}
