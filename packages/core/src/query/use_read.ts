import { useCallback, useEffect, useRef, useState } from "react";
import type { Failure } from "../result/failure";
import type { Result } from "../result/result";
import {
  forgetReads,
  peekRead,
  readThrough,
  watchRead,
  type ReadOptions,
  type ReadSnapshot,
} from "./read";

/**
 * A screen's view of one read: loading, the answer, or the failure.
 *
 * The cache answers synchronously when it has something, so a screen backed by the demo store
 * still paints its data on the first render and never flashes a skeleton. What this adds is the
 * other half: it subscribes to the key, so an answer that arrives later reaches the screen that
 * asked for it. A hook that read the cache once would show a skeleton forever against a source
 * that answers asynchronously, which is exactly what the API is.
 *
 * A refresh behind an answer that is already on screen keeps that answer and marks it
 * `refreshing`, so the screen can fade it instead of dropping a good list. If the refresh fails,
 * the answer stays and `refreshFailure` says why: a failed refresh is not an empty screen.
 */
type Answer<T> = Result<T, Failure>;

export type ReadState<T> = (
  | { status: "loading" }
  | { status: "success"; value: T; refreshing: boolean; refreshFailure?: Failure }
  | { status: "error"; failure: Failure }
) & {
  /** Drops the cached answer and reads again. The retry a failed screen offers. */
  retry: () => void;
};

function stateOf<T>(snapshot: ReadSnapshot<T>): { status: "loading" } | { status: "success"; value: T; refreshing: boolean; refreshFailure?: Failure } | { status: "error"; failure: Failure } {
  const answer = snapshot.value;
  if (!answer) return { status: "loading" };
  if (answer.isErr()) {
    // A failed read with a refresh running is a retry in progress, not an error to show yet.
    if (snapshot.refreshing) return { status: "loading" };
    return { status: "error", failure: answer.error };
  }
  return {
    status: "success",
    value: answer.value,
    refreshing: snapshot.refreshing,
    refreshFailure: snapshot.failure,
  };
}

function same(a: ReadState<unknown>, b: ReadState<unknown>): boolean {
  if (a.status !== b.status) return false;
  if (a.status === "error" && b.status === "error") return a.failure.code === b.failure.code;
  if (a.status === "success" && b.status === "success") {
    return (
      a.value === b.value &&
      a.refreshing === b.refreshing &&
      a.refreshFailure?.code === b.refreshFailure?.code
    );
  }
  return true;
}

export function useRead<T>(
  key: readonly unknown[],
  load: () => Answer<T> | Promise<Answer<T>>,
  options: ReadOptions = {},
): ReadState<T> {
  const id = JSON.stringify(key);
  const staleTime = options.staleTime;
  const signal = options.signal;
  const revision = options.revision;
  // The loader lives in a ref so an inline arrow does not restart the read on every render.
  const loadRef = useRef(load);
  loadRef.current = load;

  // The store a screen reads from is not part of its key, so a change to it has to be its own
  // reason to read again: the serial counts those changes so the effect below can depend on it.
  const seen = useRef<{ value: unknown; serial: number }>({ value: revision, serial: 0 });
  if (seen.current.value !== revision)
    seen.current = { value: revision, serial: seen.current.serial + 1 };
  const stamp = id + "|" + seen.current.serial;

  // Read during render, once per key and store revision, when the cache has nothing: the demo
  // store answers on the spot, so a new result set paints its products instead of flashing a
  // skeleton and filling in a frame later. A promise is left to the effect.
  const attempted = useRef<string | null>(null);
  const readNow = (): ReadSnapshot<T> => {
    const peeked = peekRead<T>(key);
    if (peeked.value || attempted.current === stamp) return peeked;
    attempted.current = stamp;
    readThrough(key, () => loadRef.current(), { staleTime, signal });
    return peekRead<T>(key);
  };
  const snapshot = readNow();

  const [state, setState] = useState<ReadState<T>>(() => ({
    ...stateOf<T>(peekRead<T>(key)),
    retry: () => undefined,
  }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    const pull = () => {
      if (!live) return;
      setState((previous) => {
        const next = { ...stateOf<T>(peekRead<T>(key)), retry: previous.retry };
        return same(previous, next) ? previous : next;
      });
    };
    const run = () => {
      const answer = readThrough(key, () => loadRef.current(), { staleTime, signal });
      if (answer instanceof Promise) answer.then(pull, pull);
      pull();
    };
    const stop = watchRead(key, () => {
      // An answer landed or a refresh failed: repaint from the cache. An empty cache means the
      // store dropped every answer, so the screen reads again instead of sitting on a skeleton.
      if (peekRead<T>(key).value) pull();
      else run();
    });
    run();
    return () => {
      live = false;
      stop();
    };
    // `stamp` covers the key and the store revision; the loader is read from a ref and the
    // options are primitives, so a re-render with the same key does not restart the read.
  }, [stamp, attempt, staleTime, signal]);

  const retry = useCallback(() => {
    forgetReads(key);
    setState({ status: "loading", retry });
    setAttempt((value) => value + 1);
  }, [id]);

  // The cache is the source of truth for what this screen can show right now; `state` is only
  // what the effect last saw, which is the answer until the next render catches up.
  const live = snapshot.value ? stateOf<T>(snapshot) : state;
  return { ...live, retry };
}
