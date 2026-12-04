import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const origin = 'http://127.0.0.1:5227';
const url = origin + '/static/app/tests/rbac-drawer-display/index.html';
export default defineConfig({
    testDir: '.', testMatch: 'display.spec.mjs', workers: 1, outputDir: '../../test-results/rbac-drawer-display',
    use: { baseURL: origin, channel: 'chrome', locale: 'zh-CN', timezoneId: 'Asia/Shanghai', serviceWorkers: 'block' },
    webServer: { cwd: fileURLToPath(new URL('../..', import.meta.url)), url,
        command: 'npm run dev -- --host 127.0.0.1 --port 5227 --strictPort',
        reuseExistingServer: false, env: { CSAI_API_ORIGIN: '' } }
});
