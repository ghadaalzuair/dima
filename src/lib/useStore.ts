import { createContext, useContext, useSyncExternalStore } from 'react';
import type { State, Store } from './store';

export const StoreContext = createContext<Store | null>(null);

export function useStoreApi(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('StoreContext missing');
  return s;
}

export function useAppState(): State {
  const s = useStoreApi();
  return useSyncExternalStore(s.subscribe, s.get, s.get);
}
