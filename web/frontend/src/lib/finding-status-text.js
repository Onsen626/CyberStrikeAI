// Display-only labels for the same finding state on the overview and list.
// Only labels identical in every supported language belong here.
export const SHARED_FINDING_STATUS = Object.freeze({
    open: { key: 'vulnerabilityPage.statusOpen', fallback: '待处理' },
    confirmed: { key: 'vulnerabilityPage.statusConfirmed', fallback: '已确认' },
    false_positive: { key: 'vulnerabilityPage.statusFalsePositive', fallback: '误报' }
});

export function sharedFindingStatusText(t, code) {
    if (!Object.hasOwn(SHARED_FINDING_STATUS, code)) return undefined;
    const { key, fallback } = SHARED_FINDING_STATUS[code];
    return t(key, null, fallback);
}
