import { useCallback, useContext } from 'react';
import { Form, Select } from '@douyinfe/semi-ui';
import { DrawerPopupContainerContext } from '../popup-portal-context';

function usePopupContainer() {
    const panelRef = useContext(DrawerPopupContainerContext);
    return useCallback(() => panelRef?.current ?? document.body, [panelRef]);
}

export function DrawerSelect(props) {
    const getPopupContainer = usePopupContainer();
    return <Select {...props} getPopupContainer={getPopupContainer} />;
}

export function DrawerFormSelect(props) {
    const getPopupContainer = usePopupContainer();
    return <Form.Select {...props} getPopupContainer={getPopupContainer} />;
}
