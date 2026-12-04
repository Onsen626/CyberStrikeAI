import { useMemo, useState } from 'react';
import { Button, Space, Tag, Typography } from '@douyinfe/semi-ui';
import { IconDelete, IconEdit, IconPlus } from '../../components/icons';
import { X } from '../../components/icons';
import { api } from '../../lib/http';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import { useResource } from '../../components/hooks';
import { Button as FluidButton } from '../../components/fluid/Button';
import { useFluidConfirmation } from '../../components/fluid/Confirmation';
import { DisplayBadge } from '../../components/fluid/DisplayBadge';
import { FluidDataTable } from '../../components/fluid/FluidDataTable';
import { OverflowText } from '../../components/fluid/OverflowText';
import { RefreshButton } from '../../components/fluid/RefreshButton';
import { SearchField } from '../../components/fluid/forms/SearchField';
import { typeClass } from '../../components/fluid/vendor/type-scale';
import {
    ErrorBanner, PageHeader, SectionCard, toastError, toastSuccess
} from '../../components/ui';
import RoleEditorDrawer, { DEFAULT_ROLE_NAME, formatRoleIcon } from './role-editor-drawer';
import './page.css';

const { Text } = Typography;

function RoleCatalogBadge({ tone = 'gray', children }) {
    const palette = tone === 'blue' ? 'blue' : 'grey';
    return (
        <DisplayBadge tone={tone} className={`roles-catalog-badge ${typeClass('caption')}`}
            style={{ color: `rgb(var(--semi-${palette}-8))`, backgroundColor: `rgba(var(--semi-${palette}-5), 0.15)` }}>
            {children}
        </DisplayBadge>
    );
}

function sortRoles(list) {
    return [...list].sort((a, b) => {
        if (a?.name === DEFAULT_ROLE_NAME && b?.name !== DEFAULT_ROLE_NAME) return -1;
        if (b?.name === DEFAULT_ROLE_NAME && a?.name !== DEFAULT_ROLE_NAME) return 1;
        return String(a?.name || '').localeCompare(String(b?.name || ''), 'zh-CN');
    });
}

export default function RolesManagementPage() {
    const t = useT();
    const confirmAction = useFluidConfirmation();
    const { hasPermission } = useAuth();
    const canWrite = hasPermission('roles:write');
    const canDelete = hasPermission('roles:delete');

    const [search, setSearch] = useState('');
    const [editorState, setEditorState] = useState(null); // null | { role: object | null }

    const roles = useResource(() => api.get('/roles'), []);
    const rows = useMemo(() => {
        const list = Array.isArray(roles.data?.roles) ? sortRoles(roles.data.roles) : [];
        if (!search.trim()) return list;
        const needle = search.trim().toLowerCase();
        return list.filter(role =>
            [role.name, role.description, role.workflow_id].some(value => String(value || '').toLowerCase().includes(needle))
        );
    }, [roles.data, search]);

    const remove = role => confirmAction({
        dismissible: true,
        title: `删除角色「${role.name}」？`,
        content: '已绑定该角色的对话将失去对应提示词与工具配置。',
        okText: '确定',
        cancelText: '取消',
        onOk: async () => {
            try {
                await api.del(`/roles/${encodeURIComponent(role.name)}`);
                toastSuccess('已删除');
                roles.reload();
            } catch (error) {
                toastError(error, '删除角色失败');
            }
        }
    });

    const columns = [
        {
            title: '角色', dataIndex: 'name', render: (value, record) => {
                const isDefault = value === DEFAULT_ROLE_NAME;
                const icon = formatRoleIcon(record.icon) || (isDefault ? '🔵' : '👤');
                return (
                    <div className="cs-role-name-cell">
                        <span className="cs-role-icon-badge" aria-hidden="true">{icon}</span>
                        <Space vertical spacing={0} align="start">
                            <Space spacing={6}>
                                <Text strong>{value}</Text>
                                {isDefault && <RoleCatalogBadge tone="blue">默认</RoleCatalogBadge>}
                                {record.enabled === false && <RoleCatalogBadge>已停用</RoleCatalogBadge>}
                            </Space>
                            <span className="cs-fluid-scope">
                                <OverflowText className={`roles-catalog-description ${typeClass('subtitle')}`}
                                    tooltipClassName="roles-catalog-description-tooltip" focusableWhenClipped>
                                    {record.description || '—'}
                                </OverflowText>
                            </span>
                        </Space>
                    </div>
                );
            }
        },
        {
            title: '工具', dataIndex: 'tools', width: 'var(--roles-catalog-tools-width)',
            render: (value, record) => {
                if (record.name === DEFAULT_ROLE_NAME) {
                    return <Text type="tertiary">全部工具</Text>;
                }
                return Array.isArray(value) && value.length
                    ? (
                        <Space wrap spacing={4}>
                            {value.slice(0, 4).map(tool => <Tag size="small" key={tool}>{tool}</Tag>)}
                            {value.length > 4 && <Text type="tertiary">+{value.length - 4}</Text>}
                        </Space>
                    )
                    : <Text type="tertiary">全部工具</Text>;
            }
        },
        {
            title: '工作流', dataIndex: 'workflow_id', width: 'var(--roles-catalog-workflow-width)',
            render: (value, record) => (value ? (
                <Space spacing={4} wrap>
                    <Text>{value}</Text>
                    {record.workflow_policy === 'off' && <RoleCatalogBadge>关闭自动</RoleCatalogBadge>}
                </Space>
            ) : '—')
        }
    ];

    if (canWrite || canDelete) {
        columns.push({
            title: '操作', width: 'var(--roles-catalog-actions-width)', render: (_, record) => (
                <Space>
                    {canWrite && (
                        <Button
                            size="small"
                            theme="borderless"
                            icon={<IconEdit />}
                            onClick={() => setEditorState({ role: record })}
                        >
                            编辑
                        </Button>
                    )}
                    {canDelete && record.name !== DEFAULT_ROLE_NAME && (
                        <Button
                            size="small"
                            theme="borderless"
                            type="danger"
                            icon={<IconDelete />}
                            aria-label={`删除 ${record.name}`}
                            onClick={() => remove(record)}
                        />
                    )}
                </Space>
            )
        });
    }

    return (
        <div>
            <PageHeader
                title={t('roles.title', null, '角色管理')}
                description="角色定义对话的系统提示词、可用工具与绑定工作流。"
                extra={(
                    <Space>
                        <RefreshButton appearance="legacy-light" onClick={() => roles.reload()} busy={roles.loading}>刷新</RefreshButton>
                        {canWrite && (
                            <Button
                                theme="solid"
                                type="primary"
                                icon={<IconPlus />}
                                onClick={() => setEditorState({ role: null })}
                            >
                                新建角色
                            </Button>
                        )}
                    </Space>
                )}
            />
            <SectionCard title={`角色（${rows.length}）`}>
                <ErrorBanner error={roles.error} onRetry={() => roles.reload()} />
                <FluidDataTable
                    className="roles-catalog-table"
                    role="grid"
                    scroll={{ x: 'min-content' }}
                    columns={columns}
                    dataSource={rows}
                    rowKey="name"
                    loading={roles.loading}
                    pagination={{ client: true, pageSize: 20, showRange: true, hideOnEmpty: true }}
                    toolbar={
                        <div className="roles-catalog-search">
                            <SearchField
                                width="100%"
                                value={search}
                                onChange={event => setSearch(event.currentTarget.value)}
                                placeholder="搜索角色名称"
                            />
                            {search && (
                                <FluidButton variant="ghost" size="icon-compact" tabIndex={-1}
                                    className="roles-catalog-search-clear"
                                    aria-label={t('common.clearSearch', null, '清除搜索')}
                                    onClick={() => setSearch('')}>
                                    <X size={14} aria-hidden="true" />
                                </FluidButton>
                            )}
                        </div>
                    }
                />
            </SectionCard>

            <RoleEditorDrawer
                visible={Boolean(editorState)}
                role={editorState?.role || null}
                onCancel={() => setEditorState(null)}
                onSaved={() => {
                    setEditorState(null);
                    roles.reload();
                }}
            />
        </div>
    );
}
