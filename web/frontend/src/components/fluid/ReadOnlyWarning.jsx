import { Banner, BannerTitle } from './vendor/banner';
import './readonly-warning.css';

export function ReadOnlyWarning({ className = '', children }) {
    return (
        <div className="cs-fluid-scope">
            <Banner status="warning" contrast="high" size="compact" className={`cs-readonly-warning ${className}`}
                style={{ backgroundImage: 'none', backgroundColor: 'var(--semi-color-warning-light-default)' }}>
                <BannerTitle style={{ fontVariationSettings: 'normal' }}>{children}</BannerTitle>
            </Banner>
        </div>
    );
}
