import { includeLocale } from './ci-scope.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SHARED_FINDING_STATUS, sharedFindingStatusText } from '../src/lib/finding-status-text.js';

const exact = {
    open: ['Open', '待处理'],
    confirmed: ['Confirmed', '已确认'],
    false_positive: ['FalsePositive', '误报']
};

const dictionaries = Object.fromEntries(['zh-CN', 'en-US', 'ru-RU', 'ar-SA'].filter(includeLocale).map(lang => [
    lang, JSON.parse(readFileSync(new URL(`../../static/i18n/${lang}.json`, import.meta.url), 'utf8'))
]));

test('only equal finding labels share keys across all shipped locales', () => {
    assert.deepEqual(Object.keys(SHARED_FINDING_STATUS), Object.keys(exact));
    for (const [code, [suffix, chinese]] of Object.entries(exact)) {
        assert.equal(SHARED_FINDING_STATUS[code].fallback, chinese);
        for (const [lang, dictionary] of Object.entries(dictionaries)) {
            const expected = dictionary.dashboard['status' + suffix];
            assert.equal(typeof expected, 'string', lang);
            assert.equal(sharedFindingStatusText(key => key.split('.').reduce((obj, part) => obj?.[part], dictionary), code), expected, lang);
        }
    }
});

test('divergent translations and unknown states stay outside the shared labels', () => {
    for (const [code, lang, key] of [['fixed', 'ar-SA', 'statusFixed'], ['ignored', 'ru-RU', 'statusIgnored']]) {
        if (includeLocale(lang)) assert.notEqual(dictionaries[lang].dashboard[key], dictionaries[lang].vulnerabilityPage[key]);
        assert.equal(sharedFindingStatusText(assert.fail, code), undefined);
    }
    assert.equal(sharedFindingStatusText(assert.fail, 'fixture_future_status'), undefined);
});
