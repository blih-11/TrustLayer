import { createContext, useContext, useState, type ReactNode } from 'react';

/** Height the floating tab bar takes at the bottom of the screen, so tab pages can leave room for it. */
const Ctx = createContext<{ space: number; setSpace: (n: number) => void } | null>(null);

export function TabBarSpaceProvider({ children }: { children: ReactNode }) {
  const [space, setSpace] = useState(0);
  return <Ctx.Provider value={{ space, setSpace }}>{children}</Ctx.Provider>;
}

/** 0 outside a tab navigator. Includes the bar, its gap from the screen edge and the safe area. */
export const useTabBarSpace = () => useContext(Ctx)?.space ?? 0;
export const useSetTabBarSpace = () => useContext(Ctx)?.setSpace;
