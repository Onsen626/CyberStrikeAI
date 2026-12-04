import { Tabs, TabsItem } from './vendor/base/tabs';
import './underlined-tabs.css';

export { TabsPanel } from './vendor/base/tabs';

export function UnderlinedTabs({ labels, selectedIndex, idPrefix, onSelect }) {
    return (
        <div className="cs-fluid-scope">
            <Tabs className="cs-underlined-tabs" selectedIndex={selectedIndex} idPrefix={idPrefix} onSelect={onSelect}>
                {labels.map((label, index) => (
                    <TabsItem key={index} index={index} tabIndex={selectedIndex === index ? 0 : -1} label={label} />
                ))}
            </Tabs>
        </div>
    );
}
