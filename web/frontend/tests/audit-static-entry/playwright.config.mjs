import { defineConfig } from '@playwright/test';
import { resolve, join } from 'node:path';
import { accessSync } from 'node:fs';

const root = resolve(process.env.AUDIT_STATIC_ROOT);
accessSync(join(root, 'static/app/index.html'));
const origin = 'http://127.0.0.1:5212';
export default defineConfig({
    testDir: '.', testMatch: 'entry.spec.mjs', workers: 1,
    outputDir: '../../test-results/audit-static-entry',
    use: { baseURL: origin, channel: 'chrome', locale: 'zh-CN', serviceWorkers: 'block' },
    webServer: { cwd: root, url: origin + '/static/app/', reuseExistingServer: false,
        command: 'python3 -m http.server 5212 --bind 127.0.0.1' }
});
