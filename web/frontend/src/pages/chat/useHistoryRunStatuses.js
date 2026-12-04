import { useInterval, useResource } from '../../components/hooks';
import { api } from '../../lib/http';

async function readStatuses(canReadApprovals) {
    const response = await api.get('/agent-loop/tasks');
    const runs = Array.isArray(response?.tasks) ? response.tasks : [];
    const statuses = new Map();
    for (const { conversationId, status } of runs.filter(Boolean)) {
        if (conversationId && status === 'running') statuses.set(conversationId, 'running');
    }
    if (canReadApprovals && statuses.size) {
        const pending = await api.get('/hitl/pending', { pageSize: 200 }).catch(() => null);
        for (const item of Array.isArray(pending?.items) ? pending.items : []) {
            if (!item || !statuses.has(item.conversationId)) continue;
            const reviewer = String(item.reviewer || item.decidedBy || item.decided_by || '').trim().toLowerCase();
            if ((!item.status || item.status === 'pending') && !['audit_agent', 'agent', 'ai'].includes(reviewer)) {
                statuses.set(item.conversationId, 'pending');
            }
        }
    }
    return statuses;
}

export function useHistoryRunStatuses(enabled, canReadApprovals) {
    const { data, error, reload } = useResource(
        () => readStatuses(canReadApprovals),
        [enabled, canReadApprovals],
        { skip: !enabled }
    );
    useInterval(() => {
        if (!document.hidden) reload({ silent: true });
    }, enabled ? 6000 : 0);
    return { statuses: enabled && !error ? data : null, reload };
}
