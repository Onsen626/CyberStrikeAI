import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const origin = 'http://127.0.0.1:5212';
const url = origin + '/static/app/tests/audit-dates/index.html';
export default defineConfig({
    testDir: '.', testMatch: 'display.spec.mjs', workers: 1, outputDir: '../../test-results/audit-badges',
    use: { baseURL: origin, channel: 'chrome', locale: 'zh-CN', timezoneId: 'Asia/Shanghai', serviceWorkers: 'block' },
    webServer: { cwd: fileURLToPath(new URL('../..', import.meta.url)), url,
        command: 'npm run dev -- --host 127.0.0.1 --port 5212 --strictPort',
        reuseExistingServer: false, env: { CSAI_API_ORIGIN: '' } }
});
