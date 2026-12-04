import { useEffect, useState } from 'react';
import { Tabs } from '@base-ui/react/tabs';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { Button } from '../../components/fluid/vendor/button';
import { useT } from '../../lib/i18n';

export function SettingsTabs({ mobile, activeKey, onChange, sections }) {
    const t = useT();
    const [visited, setVisited] = useState(() => new Set([activeKey]));
    useEffect(() => {
        setVisited(keys => keys.has(activeKey) ? keys : new Set(keys).add(activeKey));
    }, [activeKey]);

    return <Tabs.Root orientation={mobile ? 'horizontal' : 'vertical'} value={activeKey}
        onValueChange={onChange} className="settings-tabs">
        {/* Keep the existing left/right keyboard order, including in RTL locales. */}
        <DirectionProvider direction="ltr">
            <Tabs.List className="cs-fluid-scope settings-directory" activateOnFocus={false}
                aria-label={t('settings.title', null, '系统设置')}>
                {sections.map(({ key, label, Icon }) => <Tabs.Tab key={key} value={key}
                    tabIndex={key === activeKey ? 0 : -1}
                    render={<Button variant="ghost" leadingIcon={Icon} className="settings-tab" />}>
                    {label}
                </Tabs.Tab>)}
            </Tabs.List>
        </DirectionProvider>
        <div className="settings-tab-content">
            {sections.map(({ key, Component }) => <Tabs.Panel key={key} value={key} keepMounted className="settings-tab-panel">
                {(activeKey === key || visited.has(key)) && <Component />}
            </Tabs.Panel>)}
        </div>
    </Tabs.Root>;
}
