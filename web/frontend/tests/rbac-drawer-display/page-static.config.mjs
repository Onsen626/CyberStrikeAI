// Serve a compiled app directory read-only. No API server or dev proxy is started.
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const frontend = fileURLToPath(new URL('../..', import.meta.url));
const appDir = resolve(process.env.RBAC_STATIC_APP || fileURLToPath(new URL('../../../static/app', import.meta.url)));

export default defineConfig({
    testDir: '..', testMatch: 'rbac-page-display.spec.mjs', workers: 1,
    outputDir: '../../test-results/rbac-page-static', metadata: { libraryStaticServer: true },
    use: { baseURL: 'http://127.0.0.1:5199', channel: 'chrome', locale: 'zh-CN', serviceWorkers: 'block', actionTimeout: 5000 },
    webServer: { command: 'npm exec -- vite preview --host 127.0.0.1 --port 5231 --strictPort --outDir "$RBAC_STATIC_APP"',
        cwd: frontend, env: { RBAC_STATIC_APP: appDir, CSAI_API_ORIGIN: '' },
        url: 'http://127.0.0.1:5231/static/app/', reuseExistingServer: false }
});
