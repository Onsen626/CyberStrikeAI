import { createContext } from 'react';

// Modal controls share their drawer's overlay host; standalone controls use the primitive default.
export const PopupPortalContainerContext = createContext<HTMLElement | null>(null);
