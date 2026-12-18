import { createContext, useContext } from 'react';

/**
 * How shared controls are drawn on the current screen, so each frame matches its Figma set.
 * app: the main app. auth: sign-in, PIN and recovery (Figma C-A2: gradient background,
 * glowing 54 px buttons). form: the create-your-profile steps (Figma C-B: white page,
 * bordered cards, 48 px buttons with 8 px corners).
 */
export type Look = 'app' | 'auth' | 'form';
export const LookContext = createContext<Look>('app');
export const useLook = () => useContext(LookContext);
