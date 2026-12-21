import { useCallback, useRef, useSyncExternalStore } from "react";
import type { Store } from "../state/store";

/**
 * Binds a store to React without a provider and without re-rendering on every
 * write: the component reads one slice, and only a change to that slice wakes
 * it. The selector may be written inline; the latest one is used, so an inline
 * arrow does not resubscribe on every render.
 *
 * A selector must return a value React can compare, which means a primitive or
 * a reference the store itself holds, not a fresh object per call.
 */
export function useStore<T, U>(store: Store<T>, selector?: (value: T) => U): U {
  const selectorRef = useRef<(value: T) => U>(selector ?? ((value: T) => value as unknown as U));
  selectorRef.current = selector ?? ((value: T) => value as unknown as U);
  const subscribe = useCallback((onChange: () => void) => store.subscribe(onChange), [store]);
  const snapshot = useCallback(() => selectorRef.current(store.get()), [store]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
