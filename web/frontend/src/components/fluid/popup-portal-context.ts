import { createContext, type RefObject } from 'react';

// Modal controls share their drawer's overlay host; standalone controls use the primitive default.
export const PopupPortalContainerContext = createContext<HTMLElement | null>(null);

// Semi positions its menus relative to the drawer panel itself.
export const DrawerPopupContainerContext = createContext<RefObject<HTMLElement | null> | null>(null);
