// Keep chat-only navigation separate from the shared mock API and navigation fixtures.
export const historyDrawer = page => page.getByRole('dialog', { name: '历史会话', exact: true });
export const openHistoryDrawer = page => page.getByRole('button', { name: '历史会话', exact: true }).click();
export const closeHistoryDrawer = page => historyDrawer(page).getByRole('button', { name: '关闭', exact: true }).click();
