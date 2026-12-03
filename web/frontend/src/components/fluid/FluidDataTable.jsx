import { useState } from 'react';
import { Checkbox, Pagination, Spin } from '@douyinfe/semi-ui';
import { RefreshCw } from 'lucide-react';
import { useT } from '../../lib/i18n';
import { Button } from './Button';
import { Table, TableHeader, TableBody, TableRow, TableCell, TableHead, TableEmpty } from './vendor/table/table';
import './data-table.css';

const interactive = 'button, a, input, select, textarea, label, [role="button"], [role="checkbox"], [role="link"], [contenteditable="true"]';
const pageSizes = [10, 20, 50, 100];
const noRows = [];

/**
 * Fluid renders the rows in caller-provided order. Server pagination stays controlled;
 * a caller can opt into slicing an already loaded list with pagination.client.
 */
export function FluidDataTable({
    columns, dataSource = noRows, rowKey = 'id', loading = false, pagination = false,
    emptyText, onRefresh, toolbar, size = 'default', className = '', label,
    rowSelection, onRow
}) {
    const t = useT();
    const [localPage, setLocalPage] = useState(1);
    const [localPageSize, setLocalPageSize] = useState(() => pagination?.pageSize ?? 10);
    const client = pagination !== false && pagination.client === true;
    const page = client ? (localPage <= Math.ceil(dataSource.length / localPageSize) ? localPage : 1) : pagination?.currentPage;
    // Match the legacy pager when a refreshed list no longer includes this page.
    if (client && page !== localPage) setLocalPage(page);
    const rows = client ? dataSource.slice((page - 1) * localPageSize, page * localPageSize) : dataSource;
    const total = client ? dataSource.length : pagination?.total;
    const selected = new Set(rowSelection?.selectedRowKeys || []);
    const keyFor = record => (typeof rowKey === 'function' ? rowKey(record) : record[rowKey]);
    const selectedIndices = rowSelection
        ? rows.flatMap((record, index) => selected.has(keyFor(record)) ? [index] : [])
        : noRows;
    return (
        <div className={`cs-table-wrap cs-fluid-data-table ${className}`}>
            {(toolbar || onRefresh) && (
                <div className="cs-table-toolbar">
                    <div className="cs-table-toolbar-main">{toolbar}</div>
                    {onRefresh && (
                        <Button variant="secondary" leadingIcon={RefreshCw} onClick={onRefresh} loading={loading}>
                            {t('common.refresh', null, '刷新')}
                        </Button>
                    )}
                </div>
            )}
            <Spin spinning={loading}>
                <div className="cs-table-scroll cs-fluid-scope">
                    <Table aria-label={label} aria-busy={loading} size={size === 'small' ? 'compact' : 'default'} selectedIndices={selectedIndices}>
                        <TableHeader>
                            <TableRow>
                                {rowSelection && <TableHead scope="col">{t('common.select', null, '选择')}</TableHead>}
                                {columns.map((column, index) => (
                                    <TableHead key={column.key ?? column.dataIndex ?? index} scope="col" style={{ width: column.width, textAlign: column.align }}>
                                        {column.title}
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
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
                                                    aria-label={rowSelection.getLabel?.(record) || String(id)}
                                                    disabled={rowSelection.getCheckboxProps?.(record)?.disabled}
                                                    checked={selected.has(id)}
                                                    onChange={({ target }) => {
                                                        const keys = new Set(selected);
                                                        if (target.checked) keys.add(id);
                                                        else keys.delete(id);
                                                        rowSelection.onChange([...keys]);
                                                    }}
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
            </Spin>
            {pagination !== false && (
                <div className="cs-fluid-table-pagination">
                    {pagination.summary && <span aria-live="polite">{pagination.summary(total)}</span>}
                    <Pagination
                        currentPage={page}
                        pageSize={client ? localPageSize : pagination.pageSize}
                        total={total}
                        onPageChange={client ? setLocalPage : pagination.onPageChange}
                        onPageSizeChange={client ? setLocalPageSize : pagination.onPageSizeChange}
                        pageSizeOpts={pagination.pageSizeOpts || pageSizes}
                        showSizeChanger={pagination.showSizeChanger ?? true}
                        showTotal={pagination.showTotal ?? true}
                    />
                </div>
            )}
        </div>
    );
}
