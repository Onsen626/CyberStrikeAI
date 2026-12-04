// The special-parameter component fixtures are dev-only. Run only the real catalog here.
import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import base from '../../playwright.config.mjs';

export default defineConfig({
    ...base,
    testMatch: 'fluid-pagination.spec.mjs',
    grep: /controlled knowledge page/,
    webServer: {
        url: base.use.baseURL,
        cwd: fileURLToPath(new URL('../../../', import.meta.url)),
        // Allow Chrome's concurrent module preloads on older Python versions too.
        command: `python3 -c "from http.server import ThreadingHTTPServer as S, SimpleHTTPRequestHandler as H; S.request_queue_size=128; S(('127.0.0.1',5199),H).serve_forever()"`,
        reuseExistingServer: false
    }
});
