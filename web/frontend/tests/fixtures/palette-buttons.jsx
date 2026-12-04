import { createRoot } from 'react-dom/client';
import { Button as SemiButton } from '@douyinfe/semi-ui';
import { Button as FluidButton } from '../../src/components/fluid/Button';

export function mountButtons(host) {
    createRoot(host).render(<>
        <FluidButton variant="primary">Fluid primary</FluidButton>
        <SemiButton type="primary" theme="solid">Semi primary</SemiButton>
    </>);
}
