import { RefreshCw } from '../../components/icons';
import { DisplayBadge } from '../../components/fluid/DisplayBadge';
import { Button as FluidButton } from '../../components/fluid/Button';
import { LoadingStatus } from '../../components/fluid/InlineLoading';
import { SectionSeparator } from '../../components/fluid/SectionSeparator';
import { Tabs, TabsItem, TabsPanel } from '../../components/fluid/vendor/base/tabs';
import { useEffect, useId, useMemo, useState } from 'react';
import {
    Button, Input, Space, Tag, TextArea, Typography
} from '@douyinfe/semi-ui';
import { SearchField } from '../../components/fluid/forms/SearchField';
import { Select, SelectContent, SelectItem, SelectTrigger } from '../../components/fluid/vendor/base/select';
import { IconSend } from '../../components/icons';
import { api, errorMessage, request } from '../../lib/http';
import { useT } from '../../lib/i18n';
import { PageHeader, SectionCard, JsonViewer, toastError } from '../../components/ui';
import './page.css';

const { Text } = Typography;

const METHOD_COLOR = {
    get: 'blue', post: 'green', put: 'orange', delete: 'red', patch: 'violet', head: 'grey', options: 'grey'
};

const catalogFont = '"Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif';
const catalogText = { fontFamily: catalogFont, fontSize: 14, lineHeight: '20px', color: 'var(--semi-color-text-0)' };
const catalogMuted = { ...catalogText, color: 'var(--semi-color-text-2)' };

function MethodBadge({ method }) {
    const tone = METHOD_COLOR[method.toLowerCase()] || 'grey';
    return <DisplayBadge tone={tone} style={{
        color: `rgb(var(--semi-${tone}-8))`,
        backgroundColor: `rgba(var(--semi-${tone}-5), 0.15)`,
        borderRadius: 'var(--semi-border-radius-small)',
        boxSizing: 'border-box',
        fontFamily: catalogFont,
        fontSize: 12,
        lineHeight: '16px',
        height: 20,
        padding: '2px 8px'
    }}>{method}</DisplayBadge>;
}

function buildOperations(spec) {
    const paths = spec?.paths || {};
    const operations = [];
    Object.entries(paths).forEach(([path, methods]) => {
        Object.entries(methods || {}).forEach(([method, op]) => {
            if (!op || typeof op !== 'object') return;
            operations.push({
                id: `${method.toUpperCase()} ${path}`,
                method: method.toUpperCase(),
                path,
                summary: op.summary || op.description || '',
                tag: (op.tags && op.tags[0]) || 'default',
                operation: op
            });
        });
    });
    return operations.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
}

function pathParamNames(path) {
    return Array.from(path.matchAll(/\{([^}]+)\}/g)).map(match => match[1]);
}

function TryPanel({ operation, spec }) {
    const op = operation.operation || {};
    const params = op.parameters || [];
    const pathParams = pathParamNames(operation.path);
    const [values, setValues] = useState({});
    const [body, setBody] = useState('');
    const [result, setResult] = useState(null);
    const [sending, setSending] = useState(false);

    useEffect(() => {
        const next = {};
        pathParams.forEach(name => {
            const declared = params.find(item => item.name === name && item.in === 'path');
            next[name] = declared?.schema?.default ?? declared?.example ?? '';
        });
        params.filter(item => item.in === 'query').forEach(item => {
            if (item.schema?.default !== undefined) next[`query:${item.name}`] = String(item.schema.default);
        });
        setValues(next);
        setBody(op.requestBody ? '{\n  \n}' : '');
        setResult(null);
    }, [operation.id]);

    const send = async () => {
        setSending(true);
        setResult(null);
        try {
            if (pathParams.some(name => String(values[name] ?? '').trim() === '')) {
                toastError('请填写路径参数');
                return;
            }
            let path = operation.path;
            pathParams.forEach(name => { path = path.replace(`{${name}}`, encodeURIComponent(values[name] ?? '')); });
            const query = {};
            params.filter(item => item.in === 'query').forEach(item => {
                const value = values[`query:${item.name}`];
                if (value !== undefined && value !== '') query[item.name] = value;
            });
            const options = { method: operation.method, query, raw: true, timeout: 120000 };
            if (op.requestBody && body.trim()) {
                try {
                    options.body = JSON.parse(body);
                } catch (error) {
                    toastError('请求体不是合法 JSON');
                    setSending(false);
                    return;
                }
            }
            if (!path.startsWith('/') || path.startsWith('//')) throw new Error('接口地址必须为站内 API 路径');
            const response = await request(path.startsWith('/api/') ? path.slice(4) : path, options);
            const contentType = response.headers.get('content-type') || '';
            let payload;
            if (contentType.includes('application/json')) payload = await response.json();
            else payload = await response.text();
            setResult({ ok: true, status: response.status, payload });
        } catch (error) {
            setResult({ ok: false, status: error.status || 0, payload: errorMessage(error) });
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="api-docs-try">
            <SectionSeparator compact decorative />
            <Text strong>在线调试</Text>
            {pathParams.length > 0 && (
                <div className="api-docs-try-fields">
                    {pathParams.map(name => (
                        <label key={name} className="api-docs-try-field">
                            <span>路径参数 {name}</span>
                            <Input size="small" value={values[name] ?? ''} onChange={next => setValues(current => ({ ...current, [name]: next }))} />
                        </label>
                    ))}
                </div>
            )}
            {params.filter(item => item.in === 'query').length > 0 && (
                <div className="api-docs-try-fields">
                    {params.filter(item => item.in === 'query').map(item => (
                        <label key={item.name} className="api-docs-try-field">
                            <span>查询参数 {item.name}{item.required ? ' *' : ''}</span>
                            <Input
                                size="small"
                                value={values[`query:${item.name}`] ?? ''}
                                onChange={next => setValues(current => ({ ...current, [`query:${item.name}`]: next }))}
                                placeholder={item.description || ''}
                            />
                        </label>
                    ))}
                </div>
            )}
            {op.requestBody && (
                <div className="api-docs-try-body">
                    <span>请求体（JSON）</span>
                    <TextArea value={body} onChange={setBody} autosize={{ minRows: 5, maxRows: 14 }} />
                </div>
            )}
            <Space>
                <Button theme="solid" type="primary" icon={<IconSend />} loading={sending} onClick={send}>发送请求</Button>
                <Button onClick={() => setResult(null)}>清空结果</Button>
            </Space>
            {result && (
                <div className="api-docs-try-result">
                    <Tag color={result.ok ? 'green' : 'red'}>{result.ok ? `HTTP ${result.status}` : `失败 ${result.status || ''}`}</Tag>
                    <JsonViewer value={result.payload} title="响应" />
                </div>
            )}
        </div>
    );
}

function ReferenceTabs({ operation }) {
    const idPrefix = useId();
    const [tab, setTab] = useState(0);
    const sections = [
        { label: '参数', title: 'Request Parameters', value: operation.parameters || [] },
        { label: '请求体', title: 'Request Body', value: operation.requestBody || {} },
        { label: '响应', title: 'Responses', value: operation.responses || {} }
    ];
    return (
        <div className="cs-fluid-scope">
            <Tabs className="api-docs-reference-tabs" selectedIndex={tab} onSelect={setTab} idPrefix={idPrefix}>
                {sections.map(({ label }, index) => <TabsItem key={label} index={index} label={label} />)}
            </Tabs>
            <div className="api-docs-reference-content">
                {sections.map(({ title, value }, index) => (
                    <TabsPanel key={title} className="api-docs-reference-panel" keepMounted index={index}
                        selectedIndex={tab} idPrefix={idPrefix} tabIndex={0}>
                        <JsonViewer value={value} title={title} collapsed />
                    </TabsPanel>
                ))}
            </div>
        </div>
    );
}

export default function ApiDocsPage() {
    const t = useT();
    const [spec, setSpec] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [keyword, setKeyword] = useState('');
    const [method, setMethod] = useState('all');
    const [selectedId, setSelectedId] = useState(null);

    const load = async () => {
        setLoading(true);
        setError(null);
        try {
            const payload = await api.get('/openapi/spec');
            setSpec(payload);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const operations = useMemo(() => buildOperations(spec), [spec]);
    const filtered = useMemo(() => operations.filter(op => {
        if (method !== 'all' && op.method !== method) return false;
        if (!keyword) return true;
        const needle = keyword.toLowerCase();
        return op.path.toLowerCase().includes(needle) || op.summary.toLowerCase().includes(needle) || op.method.toLowerCase().includes(needle);
    }), [operations, keyword, method]);

    const selected = filtered.find(op => op.id === selectedId) || filtered[0] || null;
    const grouped = useMemo(() => {
        const map = new Map();
        filtered.forEach(op => {
            if (!map.has(op.tag)) map.set(op.tag, []);
            map.get(op.tag).push(op);
        });
        return [...map.entries()];
    }, [filtered]);

    return (
        <div className="api-docs-page">
            <PageHeader
                title={t('apiDocs.title', null, 'API 文档')}
                description={spec?.info?.description || 'CyberStrikeAI 开放接口'}
                extra={<FluidButton variant="secondary" leadingIcon={RefreshCw} onClick={load} loading={loading}>重新加载</FluidButton>}
            />
            <LoadingStatus loading={loading} />
            <div className="api-docs-layout" aria-busy={loading}>
                <SectionCard className="api-docs-sidebar">
                    <div className="api-docs-filters">
                        <SearchField width="100%" value={keyword} onChange={event => setKeyword(event.currentTarget.value)}
                            placeholder="搜索路径或说明" aria-label="搜索路径或说明" />
                        <div className="cs-fluid-scope">
                            <Select value={method} onValueChange={setMethod}>
                                <SelectTrigger aria-label="请求方法" />
                                <SelectContent>
                                    <SelectItem index={0} value="all">全部方法</SelectItem>
                                    {['GET', 'POST', 'PUT', 'DELETE', 'PATCH'].map((name, index) => (
                                        <SelectItem key={name} index={index + 1} value={name}>{name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <div className="api-docs-list">
                        {grouped.map(([tag, items]) => (
                            <div className="api-docs-group" key={tag}>
                                <span className="api-docs-group-title" style={{ ...catalogMuted, fontSize: 11 }}>{tag}</span>
                                {items.map(op => (
                                    <button
                                        type="button"
                                        key={op.id}
                                        aria-current={selected?.id === op.id || undefined}
                                        className={`api-docs-item ${selected?.id === op.id ? 'is-active' : ''}`}
                                        onClick={() => setSelectedId(op.id)}
                                    >
                                        <MethodBadge method={op.method} />
                                        <span className="api-docs-item-path">{op.path}</span>
                                    </button>
                                ))}
                            </div>
                        ))}
                        {!loading && grouped.length === 0 && <span style={catalogMuted}>没有匹配的接口</span>}
                    </div>
                </SectionCard>
                <div className="api-docs-detail">
                    {error && <SectionCard><span role="alert" style={{ ...catalogText, color: 'var(--semi-color-danger)' }}>{errorMessage(error)}</span></SectionCard>}
                    {selected ? (
                        <SectionCard>
                            <div className="api-docs-detail-head">
                                <MethodBadge method={selected.method} />
                                <code className="api-docs-detail-path">{selected.path}</code>
                            </div>
                            <p style={{ ...catalogText, margin: 0 }}>{selected.summary || '无说明'}</p>
                            <ReferenceTabs operation={selected.operation} />
                            <TryPanel operation={selected} spec={spec} />
                        </SectionCard>
                    ) : (
                        <SectionCard><span style={catalogMuted} aria-hidden={loading || undefined}>{loading ? '加载中…' : '选择左侧接口查看详情'}</span></SectionCard>
                    )}
                </div>
            </div>
        </div>
    );
}
