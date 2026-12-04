/**
 * 共享展示组件：页面骨架、指标卡、表格、空状态、标签、Markdown 与 JSON 视图。
 * 业务页面统一使用这些组件，避免各页重复写样式。
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
    Button, Empty, Modal, SideSheet, Table
} from '@douyinfe/semi-ui';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { IconInbox, IconRefresh } from './icons';
import { ChevronDown, ChevronUp, Copy } from './icons';
import { useT } from '../lib/i18n';
import { SEVERITY_LABEL, SEVERITY_ORDER, severityColor, statusColor } from '../lib/format';
import { errorMessage } from '../lib/http';
import { Button as FluidButton } from './fluid/Button';
import { Banner as FluidBanner, BannerAction, BannerActions, BannerTitle } from './fluid/vendor/banner';
import { Skeleton as FluidSkeleton } from './fluid/vendor/skeleton';
import { DisplayBadge } from './fluid/DisplayBadge';
import { Card as FluidCard, CardContent, CardDescription, CardHeader } from './fluid/vendor/card';
import { toastError, toastSuccess, toastWarning } from './fluid/FluidToast';

import { fontWeights } from './fluid/vendor/font-weight';
import './page-header.css';

export { toastError, toastSuccess, toastWarning };

export function PageHeader({ title, description, extra, children }) {
    return (
        <header className="cs-page-header">
            <div className="cs-page-header-main">
                <h1 className="cs-page-title" style={{ fontVariationSettings: fontWeights.bold }}>{title}</h1>
                {description && <p className="cs-page-desc">{description}</p>}
                {children}
            </div>
            {extra && <div className="cs-page-header-extra">{extra}</div>}
        </header>
    );
}

export function SectionCard({ title, description, extra, children, className = '', bodyClassName = '' }) {
    return (
        <FluidCard className={`cs-section-card ${className}`}>
            {(title || extra) && (
                <CardHeader className="cs-card-header">
                    <div className="cs-card-heading">
                        {extra && <div className="cs-card-extra">{extra}</div>}
                        {title && <div className="cs-card-heading-title"><span className="cs-section-title">{title}</span></div>}
                    </div>
                </CardHeader>
            )}
            <CardContent className="cs-card-content">
                {description && <CardDescription className="cs-section-desc" style={{ fontVariationSettings: fontWeights.normal }}>{description}</CardDescription>}
                <div className={bodyClassName}>{children}</div>
            </CardContent>
        </FluidCard>
    );
}

export function StatGrid({ metrics, columns = 4 }) {
    return (
        <div className="cs-stat-grid" style={{ '--cs-stat-columns': columns }}>
            {metrics.map(metric => (
                <StatCard key={metric.id || metric.label} {...metric} />
            ))}
        </div>
    );
}

export function StatCard({ label, value, valueTitle, detail, tone, severity, icon, onClick, pressed, loading = false }) {
    const content = (
        <>
            <span className="cs-stat-head">
                <span className="cs-stat-label" style={{ fontVariationSettings: fontWeights.normal }}>{label}</span>
                {icon && <span className={`cs-stat-icon ${tone ? `tone-${tone}` : ''}`} aria-hidden="true">{icon}</span>}
            </span>
            {loading ? <div className="cs-fluid-scope">
                <FluidSkeleton className="cs-stat-skeleton" aria-hidden="true" />
            </div> : (
                <span className={`cs-stat-value ${tone ? `tone-${tone}` : ''}`} title={valueTitle}>
                    {value ?? '—'}
                </span>
            )}
            {detail && <span className="cs-stat-detail">{detail}</span>}
        </>
    );
    return onClick ? (
        <FluidCard className="cs-stat-card is-clickable" data-severity={severity}>
            <FluidButton
                variant="ghost"
                className="cs-stat-action"
                onClick={onClick}
                aria-label={String(label)}
                aria-pressed={pressed}
            >
                {content}
            </FluidButton>
        </FluidCard>
    ) : (
        <FluidCard className="cs-stat-card cs-stat-card-static" data-severity={severity}>
            <CardContent className="cs-card-content">{content}</CardContent>
        </FluidCard>
    );
}

export function DataTable({
    columns, dataSource, rowKey = 'id', loading, pagination, emptyText, onRefresh,
    toolbar, size = 'default', className = '', ...rest
}) {
    const t = useT();
    const mergedPagination = pagination === false ? false : {
        pageSize: 10,
        showSizeChanger: true,
        pageSizeOpts: [10, 20, 50, 100],
        showTotal: true,
        ...(pagination || {})
    };
    return (
        <div className={`cs-table-wrap ${className}`}>
            {(toolbar || onRefresh) && (
                <div className="cs-table-toolbar">
                    <div className="cs-table-toolbar-main">{toolbar}</div>
                    {onRefresh && (
                        <Button icon={<IconRefresh />} theme="borderless" onClick={onRefresh} loading={loading}>
                            {t('common.refresh', null, '刷新')}
                        </Button>
                   )}
                </div>
            )}
            <div className="cs-table-scroll">
                <Table
                    columns={columns}
                    dataSource={dataSource || []}
                    rowKey={rowKey}
                    loading={loading}
                    pagination={mergedPagination}
                    size={size}
                    empty={<Empty image={<IconInbox size="extra-large" />} title={emptyText || t('common.noData', null, '暂无数据')} description={null} className="cs-table-empty" />}
                    {...rest}
                />
            </div>
        </div>
    );
}

export function ErrorBanner({ error, onRetry }) {
    const t = useT();
    if (!error) return null;
    return (
        <div className="cs-fluid-scope">
            <FluidBanner status="error" contrast="high" className="cs-error-banner">
                <BannerTitle>{errorMessage(error, t('common.loadFailed', null, '加载失败'))}</BannerTitle>
                {onRetry && <BannerActions><BannerAction onClick={onRetry}>{t('common.refresh', null, '刷新')}</BannerAction></BannerActions>}
            </FluidBanner>
        </div>
    );
}

export function SeverityTag({ severity, size = 'small' }) {
    const key = String(severity || '').toLowerCase();
    const known = SEVERITY_ORDER.includes(key);
    return (
        <DisplayBadge size={size} tone={severityColor(key)} className="cs-severity-tag"
            data-severity={known ? key : undefined}
            style={{
                borderRadius: '999px',
                ...(known && {
                    color: 'var(--cs-severity-tag-text, var(--cs-severity-accent))',
                    backgroundColor: 'var(--cs-severity-fill)'
                })
            }}>
            {SEVERITY_LABEL[key] || severity || '—'}
        </DisplayBadge>
    );
}

export function StatusTag({ status, label, size = 'small' }) {
    const key = String(status || '').toLowerCase();
    return <DisplayBadge size={size} tone={statusColor(key)}>{label || status || '—'}</DisplayBadge>;
}

export function CopyButton({ text, label, size = 'default', theme = 'borderless' }) {
    const t = useT();
    return (
        <FluidButton
            size={label ? (size === "small" ? "compact" : "default") : (size === "small" ? "icon-compact" : "icon")}
            variant={theme === "solid" ? "primary" : theme === "light" ? "secondary" : "ghost"}
            leadingIcon={Copy}
            aria-label={label || t('common.copy', null, '复制')}
            onClick={async () => {
                try {
                    await navigator.clipboard.writeText(String(text ?? ''));
                    toastSuccess(t('common.copied', null, '已复制'));
                } catch (error) {
                    toastError(error, t('common.copyFailed', null, '复制失败'));
                }
            }}
        >
            {label}
        </FluidButton>
    );
}

export function MarkdownView({ content, className = '' }) {
    const html = useMemo(() => {
        const raw = marked.parse(String(content ?? ''), { breaks: true, gfm: true });
        return DOMPurify.sanitize(raw, { ADD_ATTR: ['target', 'rel'] });
    }, [content]);
    return <div className={`cs-markdown ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function JsonViewer({ value, collapsed = false, title }) {
    const [open, setOpen] = useState(!collapsed);
    const bodyId = useId();
    const t = useT();
    const text = useMemo(() => {
        try {
            return JSON.stringify(value, null, 2);
        } catch (error) {
            return String(value);
        }
    }, [value]);
    return (
        <div className="cs-json-viewer">
            <div className="cs-json-viewer-head">
                <strong className="cs-json-viewer-title" style={{ fontVariationSettings: fontWeights.semibold }}>
                    {title || 'JSON'}
                </strong>
                <span className="cs-json-viewer-actions">
                    <CopyButton text={text} />
                    <FluidButton variant="ghost" size="icon-compact" leadingIcon={open ? ChevronUp : ChevronDown}
                        aria-controls={bodyId} aria-expanded={open} aria-label={t(open ? 'common.collapse' : 'common.expand', null, open ? '收起' : '展开')}
                        onClick={() => setOpen(current => !current)} />
                </span>
            </div>
            <pre id={bodyId} className="cs-json-viewer-body" hidden={!open}>{text}</pre>
        </div>
    );
}

export { KeyValueList } from './fluid/KeyValueList';

export function confirmAction({ title, content, okText, danger = true, onOk }) {
    Modal.confirm({
        title,
        content,
        okText: okText || '确定',
        cancelText: '取消',
        okButtonProps: danger ? { type: 'danger' } : undefined,
        onOk
    });
}

export function useConfirmDelete() {
    return (title, onOk) => confirmAction({ title, content: null, onOk });
}

const DRAWER_FOCUSABLE = 'a[href], button, input, select, textarea, iframe, [tabindex], [contenteditable="true"]';

export function Drawer({
    title, visible, onCancel, width = 560, footer, children, className, closeOnEsc = true, mask = true, maskClosable = true,
    onOk, formId, okText, cancelText, okButtonProps, cancelButtonProps, confirmLoading, ...rest
}) {
    const t = useT();
    const dialogRef = useRef(null);
    const [pending, setPending] = useState(false);
    const loading = confirmLoading ?? pending;

    // SideSheet owns the dialog DOM and reserves its wrapper props for animation.
    const focusDialog = useCallback(anchor => {
        const dialog = anchor?.closest('[role="dialog"]');
        if (!dialog) return;
        dialogRef.current = dialog;
        const trigger = document.activeElement;
        if (mask) {
            dialog.setAttribute('aria-modal', 'true');
            queueMicrotask(() => {
                if (dialogRef.current === dialog && !dialog.contains(document.activeElement)) {
                    dialog.focus({ preventScroll: true });
                }
            });
        }
        return () => {
            dialogRef.current = null;
            if (!mask) return;
            dialog.removeAttribute('aria-modal');
            const active = document.activeElement;
            if (trigger?.isConnected && (dialog.contains(active) || active === document.body)) {
                trigger.focus({ preventScroll: true });
            }
        };
    }, [mask]);

    useEffect(() => {
        if (!visible) return;
        // An open Select can consume Escape before it bubbles to window.
        // Only handle a key originating at this drawer's own expanded control.
        const closeFromMenu = event => {
            if (event.key !== 'Escape' || event.defaultPrevented || !closeOnEsc || !onCancel) return;
            const target = event.target;
            if (!(target instanceof Element) || !dialogRef.current ||
                target.closest('[role="dialog"]') !== dialogRef.current ||
                !target.closest('[role="combobox"][aria-expanded="true"]')) return;
            event.preventDefault();
            onCancel(event);
        };
        const handleKeyDown = event => {
            const dialog = dialogRef.current;
            const active = document.activeElement;
            if (event.defaultPrevented || !dialog?.contains(active)) return;
            if (event.key === 'Escape' && closeOnEsc && onCancel) {
                event.preventDefault();
                onCancel(event);
            }
            if (event.key !== 'Tab' || !mask) return;

            const tabbable = [...dialog.querySelectorAll(DRAWER_FOCUSABLE)]
                .filter(node => node.tabIndex >= 0 && !node.matches(':disabled') && node.getClientRects().length);
            const first = tabbable[0];
            const last = tabbable.at(-1);
            if (!first || (event.shiftKey ? active === first || active === dialog : active === last)) {
                event.preventDefault();
                (event.shiftKey ? last : first)?.focus();
            }
        };
        window.addEventListener('keydown', closeFromMenu, true);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', closeFromMenu, true);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [closeOnEsc, mask, onCancel, visible]);

    const handleOk = event => {
        if (loading) return;
        const result = onOk?.(event);
        if (confirmLoading === undefined && typeof result?.then === 'function') {
            setPending(true);
            const finish = () => setPending(false);
            Promise.resolve(result).then(finish, finish);
        }
    };

    const actions = footer === undefined && (onOk || formId) ? (
        <>
            {onCancel && (
                <Button type="tertiary" onClick={onCancel} {...cancelButtonProps}>
                    {cancelText || t('common.cancel', null, '取消')}
                </Button>
            )}
            <Button
                theme="solid"
                type="primary"
                {...okButtonProps}
                loading={loading}
                disabled={loading || okButtonProps?.disabled}
                onClick={formId ? undefined : handleOk}
                form={formId}
                htmlType={formId ? 'submit' : 'button'}
            >
                {okText || t('common.ok', null, '确定')}
            </Button>
        </>
    ) : footer;

    return (
        <SideSheet
            title={title}
            visible={visible}
            onCancel={onCancel}
            width={width}
            footer={actions}
            mask={mask}
            maskClosable={maskClosable && !loading}
            closeOnEsc={false}
            className={`cs-drawer ${className || ''}`}
            aria-label={typeof title === 'string' ? title : undefined}
            {...rest}
        >
            <span hidden ref={focusDialog} />
            {children}
        </SideSheet>
    );
}
