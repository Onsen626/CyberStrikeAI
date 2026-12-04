import { useEffect, useState } from 'react';
import { api } from '../../lib/http';

const DAY = 86400000;

// 以最新匹配记录的本地创建日期为末日。每天使用整数编号，避免夏令时影响日期间隔。
function localDay(value) {
    if (!value) return NaN;
    const date = new Date(value);
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY;
}

async function loadTrend(scope, signal) {
    const days = [];
    const limit = 100;
    for (let page = 1; ; page++) {
        const result = await api.get('/vulnerabilities', {
            ...scope, sort: 'latest', summary: 'true', limit, page
        }, { signal });
        for (const row of result.vulnerabilities || []) {
            const day = localDay(row.created_at);
            if (!Number.isFinite(day)) continue;
            if (!days.length) {
                for (let i = 6; i >= 0; i--) {
                    const label = new Date((day - i) * DAY).toISOString().slice(0, 10);
                    days.push({ day: day - i, label, caption: label.slice(5), count: 0 });
                }
            }
            const offset = day - days[0].day;
            if (offset < 0) return days;
            if (days[offset]) days[offset].count++;
        }
        if (page * limit >= result.total || !result.vulnerabilities?.length) return days;
    }
}

export default function useDiscoveryTrend(scopeKey, version) {
    const [result, setResult] = useState(null);
    useEffect(() => {
        const controller = new AbortController();
        loadTrend(JSON.parse(scopeKey), controller.signal).then(days => {
            if (!controller.signal.aborted) setResult({ scopeKey, version, days });
        }).catch(error => {
            if (!controller.signal.aborted) setResult({ scopeKey, version, error });
        });
        return () => controller.abort();
    }, [scopeKey, version]);
    return result?.scopeKey === scopeKey && result.version === version ? result : null;
}
