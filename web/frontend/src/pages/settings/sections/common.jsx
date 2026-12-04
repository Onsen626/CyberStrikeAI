/** 系统设置各分区的共用小件：权限提示、加载骨架、只读键值行。 */
import { Banner, BannerTitle } from '../../../components/fluid/vendor/banner';
import { SkeletonParagraph } from '../../../components/fluid/SkeletonParagraph';
import { useT } from '../../../lib/i18n';

export function PermissionBanner({ permission, label }) {
    const t = useT();
    return (
        <div className="cs-fluid-scope">
            <Banner status="warning" contrast="high" className="settings-permission-banner"
                style={{ backgroundImage: 'none' }}>
                <BannerTitle>{t(
                    'settings.permissionMissing',
                    { permission },
                    `当前账号缺少 ${permission} 权限，无法${label || '访问该分区'}。`
                )}</BannerTitle>
            </Banner>
        </div>
    );
}

export function LoadingBlock({ rows = 4 }) {
    return <SkeletonParagraph rows={rows} className="settings-loading-block" />;
}

export function Hint({ children }) {
    return <span className="settings-hint">{children}</span>;
}

export function Mono({ children }) {
    return <span className="settings-mono">{children}</span>;
}
