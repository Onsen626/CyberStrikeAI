import config from './playwright.config.mjs';

export default { ...config, testMatch: 'public-trigger.spec.mjs', outputDir: '../../test-results/audit-public-trigger' };
