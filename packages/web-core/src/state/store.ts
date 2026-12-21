/**
 * A store with immutable updates.
 *
 * The rule the outline makes and this file enforces: an update produces a new
 * value, and a listener is told only when the value actually changed. Nothing
 * mutates in place, so a derived value can be compared by reference and a
 * component can skip work it does not need to do.
 */
export type Listener<T> = (value: T) => void;

export type Selection<U> = {
  get(): U;
  subscribe(listener: Listener<U>): () => void;
};

export type Store<T> = {
  get(): T;
  set(next: T | ((current: T) => T)): void;
  subscribe(listener: Listener<T>): () => void;
  select<U>(selector: (value: T) => U, equals?: (left: U, right: U) => boolean): Selection<U>;
  reset(): void;
};

export type StoreOptions<T> = {
  name?: string;
  /** Reference equality by default; pass a shallow compare for objects. */
  equals?: (left: T, right: T) => boolean;
  /** Freeze every value in development so an accidental mutation throws. */
  freeze?: boolean;
};

function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  Object.freeze(value);
  for (const entry of Object.values(value as Record<string, unknown>)) deepFreeze(entry);
  return value;
}

export function shallowEqual<T>(left: T, right: T): boolean {
  if (Object.is(left, right)) return true;
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null) return false;
  const leftKeys = Object.keys(left as Record<string, unknown>);
  const rightKeys = Object.keys(right as Record<string, unknown>);
  if (leftKeys.length !== rightKeys.length) return false;
  return leftKeys.every(
    (key) =>
      Object.is(
        (left as Record<string, unknown>)[key],
        (right as Record<string, unknown>)[key],
      ),
  );
}

export function createStore<T>(initial: T, options: StoreOptions<T> = {}): Store<T> {
  const equals = options.equals ?? Object.is;
  let value = options.freeze ? deepFreeze(initial) : initial;
  const listeners = new Set<Listener<T>>();

  function publish() {
    for (const listener of [...listeners]) listener(value);
  }

  return {
    get() {
      return value;
    },
    set(next) {
      const candidate = typeof next === "function" ? (next as (current: T) => T)(value) : next;
      if (equals(value, candidate)) return;
      value = options.freeze ? deepFreeze(candidate) : candidate;
      publish();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    select<U>(selector: (current: T) => U, selectionEquals: (left: U, right: U) => boolean = Object.is): Selection<U> {
      let last = selector(value);
      const selectionListeners = new Set<Listener<U>>();
      listeners.add((current) => {
        const next = selector(current);
        if (selectionEquals(last, next)) return;
        last = next;
        for (const listener of [...selectionListeners]) listener(next);
      });
      return {
        get: () => last,
        subscribe(listener) {
          selectionListeners.add(listener);
          return () => selectionListeners.delete(listener);
        },
      };
    },
    reset() {
      if (equals(value, initial)) return;
      value = options.freeze ? deepFreeze(initial) : initial;
      publish();
    },
  };
}
