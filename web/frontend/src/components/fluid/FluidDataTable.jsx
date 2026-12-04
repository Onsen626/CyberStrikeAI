import { useState } from 'react';
import { useT } from '../../lib/i18n';
import { FluidPagination } from './FluidPagination';
import { RefreshButton } from './RefreshButton';
import { Table, TableHeader, TableBody, TableRow, TableCell, TableHead, TableEmpty } from './vendor/table/table';
import { Checkbox } from './vendor/base/checkbox';
import { Skeleton } from './vendor/skeleton';
import './data-table.css';

const interactive = 'button, a, input, select, textarea, label, [role="button"], [role="checkbox"], [role="link"], [contenteditable="true"]';
const pageSizes = [10, 20, 50, 100];
const noRows = [];

/**
 * Fluid renders the rows in caller-provided order. Server pagination stays controlled;
 * a caller can opt into slicing an already loaded list with pagination.client.
 * Controlled callers may set pagination.preserveFirstRecord to retain the
 * previous first record's page when the page size changes.
 * With resetOnDataChange, resetPageSizeOnDataChange also restores the initial
 * page size for callers whose legacy tables reset both values.
 * A caller-owned toolbarAction can retain an existing trailing control.
 */
export function FluidDataTable({
    columns, dataSource = noRows, rowKey = 'id', loading = false, pagination = false,
    emptyText, onRefresh, toolbar, toolbarAction, size = 'default', className = '', label, role,
    rowSelection, onRow, scroll
}) {
    const t = useT();
    const [localPage, setLocalPage] = useState(1);
    const [localPageSize, setLocalPageSize] = useState(() => pagination?.pageSize ?? 10);
    const client = pagination !== false && pagination.client === true;
    const sourceKey = client && pagination.resetOnDataChange ? dataSource : null;
    const [lastSourceKey, setLastSourceKey] = useState(sourceKey);
    const sourceChanged = sourceKey !== lastSourceKey;
    if (sourceChanged) {
        setLastSourceKey(sourceKey);
        if (pagination?.resetPageSizeOnDataChange) setLocalPageSize(pagination.pageSize ?? 10);
    }
    const pageInRange = localPage <= Math.ceil(dataSource.length / localPageSize);
    const page = client ? (!sourceChanged && pageInRange ? localPage : 1) : pagination?.currentPage;
    // Some legacy catalogs return to the first page on a successful list refresh.
    if (client && page !== localPage) setLocalPage(page);
    const rows = client ? dataSource.slice((page - 1) * localPageSize, page * localPageSize) : dataSource;
    const total = client ? dataSource.length : pagination?.total;
    const selected = new Set(rowSelection?.selectedRowKeys || []);
    const keyFor = record => (typeof rowKey === 'function' ? rowKey(record) : record[rowKey]);
    const selectionRows = rowSelection
        ? rows.map(record => ({ id: keyFor(record), disabled: rowSelection.getCheckboxProps?.(record)?.disabled }))
        : noRows;
    const selectedIndices = selectionRows.flatMap(({ id }, index) => selected.has(id) ? [index] : []);
    const selectableKeys = selectionRows.filter(({ disabled }) => !disabled).map(({ id }) => id);
    const selectedCount = selectableKeys.filter(id => selected.has(id)).length;
    const allChecked = selectedCount > 0 && selectedCount === selectableKeys.length;
    const mixed = selectedCount > 0 && !allChecked;

    const changeSelection = (ids, checked) => {
        const keys = new Set(selected);
        for (const id of ids) {
            if (checked) keys.add(id);
            else keys.delete(id);
        }
        // As with the legacy table, keys may include other pages; records come from loaded data.
        rowSelection.onChange([...keys], dataSource.filter(record => keys.has(keyFor(record))));
    };
    return (
        <div className={`cs-table-wrap cs-fluid-data-table ${className}`}>
            {(toolbar || toolbarAction || onRefresh) && (
                <div className="cs-table-toolbar">
                    <div className="cs-table-toolbar-main">{toolbar}</div>
                    {toolbarAction ?? (onRefresh && (
                        <RefreshButton busy={loading} onClick={onRefresh}>
                            {t('common.refresh', null, '刷新')}
                        </RefreshButton>
                    ))}
                </div>
            )}
            <div className="cs-fluid-table-frame">
                <div className="cs-table-scroll cs-fluid-scope">
                    <Table
                        aria-label={label}
                        aria-busy={loading}
                        role={role}
                        size={size === 'small' ? 'compact' : 'default'}
                        selectedIndices={selectedIndices}
                        style={scroll?.x ? { minWidth: scroll.x, tableLayout: 'fixed' } : undefined}
                    >
                        <TableHeader>
                            <TableRow>
                                {rowSelection && (
                                    <TableHead scope="col" className="cs-fluid-table-select">
                                        <Checkbox
                                            className="cs-fluid-table-checkbox"
                                            aria-label={t('common.selectAllOnPage', null, '全选本页')}
                                            indeterminate={mixed}
                                            checked={allChecked}
                                            disabled={loading || selectableKeys.length === 0}
                                            onCheckedChange={checked => changeSelection(selectableKeys, checked)}
                                        />
                                    </TableHead>
                                )}
                                {columns.map((column, index) => (
                                    <TableHead key={column.key ?? column.dataIndex ?? index} scope="col" style={{ width: column.width, textAlign: column.align }}>
                                        {column.title}
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading && rows.length === 0 && Array.from({ length: Math.min(3, pagination?.pageSize ?? 3) }, (_, index) => (
                                <TableRow key={index} aria-hidden="true">
                                    {rowSelection && <TableCell><Skeleton className="cs-table-skeleton-check" /></TableCell>}
                                    {columns.map((column, columnIndex) => (
                                        <TableCell key={column.key ?? column.dataIndex ?? columnIndex}>
                                            <Skeleton className="cs-table-skeleton-text" />
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))}
                            {rows.map((record, index) => {
                                const id = keyFor(record);
                                const { onClick, ...rowProps } = onRow?.(record, index) || {};
                                return (
                                    <TableRow
                                        key={id}
                                        index={index}
                                        {...rowProps}
                                        onClick={onClick && (event => {
                                            if (!event.target.closest(interactive)) onClick(event);
                                        })}
                                    >
                                        {rowSelection && (
                                            <TableCell>
                                                <Checkbox
                                                    className="cs-fluid-table-checkbox"
                                                    aria-label={rowSelection.getLabel?.(record) || String(id)}
                                                    disabled={loading || selectionRows[index].disabled}
                                                    checked={selected.has(id)}
                                                    onCheckedChange={checked => changeSelection([id], checked)}
                                                />
                                            </TableCell>
                                        )}
                                        {columns.map((column, columnIndex) => {
                                            const value = record[column.dataIndex];
                                            return (
                                                <TableCell key={column.key ?? column.dataIndex ?? columnIndex} style={{ textAlign: column.align }}>
                                                    {column.render ? column.render(value, record, index) : value}
                                                </TableCell>
                                            );
                                        })}
                                    </TableRow>
                                );
                            })}
                            {!loading && dataSource.length === 0 && (
                                <TableEmpty columns={columns.length + Number(Boolean(rowSelection))}
                                    title={emptyText || t('common.noData', null, '暂无数据')} />
                            )}
                        </TableBody>
                    </Table>
                </div>
                {loading && rows.length > 0 && (
                    <div className="cs-fluid-scope cs-table-refresh-cover" aria-hidden="true">
                        <Skeleton className="cs-table-refresh-progress" />
                    </div>
                )}
            </div>
            {pagination !== false && (!pagination.hideOnEmpty || total > 0) && (
                <div className="cs-fluid-table-pagination">
                    {pagination.summary && <span aria-live="polite">{pagination.summary(total)}</span>}
                    <FluidPagination
                        currentPage={page}
                        pageSize={client ? localPageSize : pagination.pageSize}
                        total={total}
                        onPageChange={client ? setLocalPage : pagination.onPageChange}
                        onPageSizeChange={client ? setLocalPageSize : pagination.onPageSizeChange}
                        preserveFirstRecord={pagination.preserveFirstRecord ?? client}
                        pageSizeOpts={pagination.pageSizeOpts || pageSizes}
                        showQuickJumper={pagination.showQuickJumper}
                        showSizeChanger={pagination.showSizeChanger ?? true}
                        showTotal={pagination.showTotal ?? true}
                        showRange={pagination.showRange}
                    />
                </div>
            )}
        </div>
    );
}
