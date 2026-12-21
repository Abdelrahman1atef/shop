import { createStore, shallowEqual, type Selection, type Store } from "./store";

/**
 * Derived state is computed from the state that already exists, never stored
 * beside it. Two copies of a total drift the first time one write forgets the
 * other; one computed value cannot.
 */
export function derived<T, U>(
  store: Store<T>,
  compute: (value: T) => U,
  equals?: (left: U, right: U) => boolean,
): Selection<U> {
  return store.select(compute, equals);
}

/** Anything with a change notification; keeps this helper usable from any store shape. */
export type Subscribable = { subscribe(listener: () => void): () => void };

/** Joins several stores into one derived selection. */
export function derivedFrom<U>(sources: readonly Subscribable[], compute: () => U): Selection<U> {
  const value = createStore(compute());
  const recompute = () => value.set(compute());
  for (const source of sources) source.subscribe(recompute);
  return value.select((current) => current);
}

/**
 * Memoises a computation against the identity of its arguments, so a render
 * that changes something unrelated does not redo the work. Each memoised
 * function keeps its own last call, which is why this is a factory and not a
 * shared helper: two screens memoising with one slot would evict each other.
 */
export function createMemo<Args extends unknown[], U>(compute: (...args: Args) => U): (...args: Args) => U {
  let lastArgs: Args | undefined;
  let lastValue: U;
  let primed = false;
  return (...args: Args): U => {
    if (primed && lastArgs && lastArgs.length === args.length && lastArgs.every((entry, index) => Object.is(entry, args[index]))) {
      return lastValue;
    }
    lastValue = compute(...args);
    lastArgs = args;
    primed = true;
    return lastValue;
  };
}

export type Totals = { subtotal: number; shipping: number; discount: number; total: number };

/**
 * Money totals are derived, in integer minor units, from the lines that are
 * already in state. A total is never sent by the client as authority; this
 * helper exists for the preview the screen shows beside the server's number.
 */
export function deriveTotals(input: {
  lines: readonly { unitMinor: number; quantity: number }[];
  shippingMinor?: number;
  discountMinor?: number;
}): Totals {
  let subtotal = 0;
  for (const line of input.lines) subtotal += line.unitMinor * Math.max(0, Math.trunc(line.quantity));
  const shipping = Math.max(0, Math.trunc(input.shippingMinor ?? 0));
  const discount = Math.min(subtotal, Math.max(0, Math.trunc(input.discountMinor ?? 0)));
  return { subtotal, shipping, discount, total: subtotal - discount + shipping };
}

export { shallowEqual };
