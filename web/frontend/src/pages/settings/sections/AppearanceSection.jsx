import { useLayoutEffect, useRef } from 'react';
import { RadioGroup, RadioItem } from './appearance/radio-group';
import { useTheme } from '../../../lib/theme';
import { LANGUAGES, useI18n, useT } from '../../../lib/i18n';
import { SectionCard } from '../../../components/ui';
import { DisplayBadge } from '../../../components/fluid/DisplayBadge';
import { Select, SelectTrigger, SelectContent, SelectItem } from '../../../components/fluid/vendor/base/select';
import { Hint } from './common';
import './appearance.css';

const themes = [
    { id: 'system', fallback: '跟随系统' },
    { id: 'light', fallback: '浅色' },
    { id: 'dark', fallback: '暗色' }
];

// A direction change remounts the settings subtree. Keep the focus request
// until the replacement language selector has loaded its translations.
let focusAfterDirectionChange;

function AppearanceChoice({ label, options, value, onChange, triggerRef }) {
    return (
        <div className="cs-fluid-scope">
            <Select value={value} onValueChange={onChange}>
                <SelectTrigger ref={triggerRef} className="settings-appearance-select" aria-label={label} />
                <SelectContent className="settings-appearance-options">
                    {options.map(({ id, label: name }, index) => (
                        <SelectItem key={id} value={id} index={index}>{name}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

export default function AppearanceSection() {
    const t = useT();
    const { preference, theme, setPreference } = useTheme();
    const { lang, ready, setLanguage } = useI18n();
    const languageTrigger = useRef(null);
    useLayoutEffect(() => {
        if (ready && focusAfterDirectionChange === lang) {
            focusAfterDirectionChange = undefined;
            languageTrigger.current?.focus({ preventScroll: true });
        }
    }, [lang, ready]);
    const chooseLanguage = next => {
        if ((lang === 'ar-SA') !== (next === 'ar-SA')) focusAfterDirectionChange = next;
        setLanguage(next);
    };
    const themeTitle = t('theme.titleSystem', null, '外观主题');
    const languageTitle = t('settings.languageTitle', null, '界面语言');

    return (
        <>
            <SectionCard title={themeTitle}
                description={t('settings.appearanceThemeDesc', null, '主题与语言只保存在当前浏览器（localStorage），不会写入服务端配置。')}>
                <div className="cs-fluid-scope">
                    <RadioGroup className="settings-appearance-radios" aria-label={themeTitle}
                        size="compact" selectedIndex={themes.findIndex(option => option.id === preference)}>
                        {themes.map(({ id, fallback }, index) => (
                            <RadioItem key={id} index={index} onSelect={() => setPreference(id)} label={t('theme.' + id, null, fallback)} />
                        ))}
                    </RadioGroup>
                </div>
                <div className="settings-appearance-row settings-appearance-status">
                    <DisplayBadge tone="blue" role="status">
                        {t('settings.currentTheme', null, '当前生效')}：{theme === 'dark' ? t('theme.dark', null, '暗色') : t('theme.light', null, '浅色')}
                    </DisplayBadge>
                    <Hint>{`preference = ${preference}`}</Hint>
                </div>
            </SectionCard>
            <SectionCard title={languageTitle}
                description={t('settings.languageDesc', null, '切换到独立语言包；缺失词条回落到中文。')}>
                <div className="settings-appearance-row">
                    <AppearanceChoice label={languageTitle} options={LANGUAGES} value={lang} onChange={chooseLanguage} triggerRef={languageTrigger} />
                    <Hint><bdi>{lang}</bdi></Hint>
                </div>
            </SectionCard>
        </>
    );
}
