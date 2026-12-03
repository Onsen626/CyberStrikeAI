import { createRoot } from 'react-dom/client';
import { SeverityTag, StatusTag } from '../../src/components/ui';

export function mountBadges(host) {
    createRoot(host).render(
        <>
            <StatusTag status="completed" label="已完成" />
            <StatusTag status="unknown_fixture" />
            <StatusTag />
            <SeverityTag severity="medium" />
        </>
    );
}
