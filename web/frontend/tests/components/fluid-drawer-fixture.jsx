import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FluidDrawer } from '../../src/components/fluid/Drawer';
import { I18nProvider } from '../../src/lib/i18n';

function Demo() {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button type="button" onClick={() => setOpen(true)}>查看测试记录</button>
            <FluidDrawer title="测试记录" visible={open} onCancel={() => setOpen(false)}
                width={320} footer={null} closeOnEsc={false}>
                <p>抽屉无页脚，关闭键行为由调用方决定。</p>
            </FluidDrawer>
        </>
    );
}

export function mountDrawerFixture(host) {
    createRoot(host).render(<I18nProvider><Demo /></I18nProvider>);
}
