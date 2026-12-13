import { createContext, useContext } from 'react';

export const StartUpgradeContext = createContext<(() => void) | null>(null);

export function useStartUpgrade() {
  return useContext(StartUpgradeContext);
}
