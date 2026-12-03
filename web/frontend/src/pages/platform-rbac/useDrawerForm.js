import { useId } from 'react';

// Semi portals must stay inside the modal so its focus and pointer handling include the menu.
export function useDrawerForm() {
    const formId = useId();
    const getPopupContainer = () => document.getElementById(formId)?.closest('[role="dialog"]');
    return { formId, getPopupContainer };
}
