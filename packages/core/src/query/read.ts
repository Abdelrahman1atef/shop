import type { Failure } from "../result/failure";
import type { Result } from "../result/result";

/**
 * The read-through cache over the repository layer.
 *
 * Every screen that asks for the same thing gets one answer: the first caller runs the read,
 * the next ones join it while it is in flight, and a read that has already been answered is
 * served from the cache until its stale time is up. A stale entry is answered immediately and
 * refreshed behind the caller, which is what keeps a filter change instant while the numbers
 * behind it are brought up to date.
 *
 * A read that returns a value synchronously (the demo store) is cached the same way as one that
 * returns a promise (the API), so a screen keeps its current shape either way. The `signal`
 * lets a route change or a superseded search drop a read that is no longer wanted.
 */
type Answer<T> = Result<T, Failure>;
type Entry = {
  value: Answer<unknown>;
  at: number;
  /** True while a refresh runs behind an answer that is already on screen. */
  refreshing: boolean;
  /** Why the last refresh failed. The answer above it stays: a failed refresh is not a failed screen. */
  failure?: Failure;
};

const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<Answer<unknown>>>();
/** Screens watching one key, so an answer arriving later still reaches the screen that asked. */
const watchers = new Map<string, Set<() => void>>();

export type ReadOptions = {
  /** How long an answer stays fresh. Zero re-reads on every mount. */
  staleTime?: number;
  /** Aborts the caller's wait when the screen it was for is gone. */
  signal?: AbortSignal;
  /**
   * The thing a screen reads from, when it is not part of the key: the demo store answers from
   * its own state, so a change to it has to be a reason to read again. The hook depends on it.
   */
  revision?: unknown;
};

function idOf(key: readonly unknown[]): string {
  return JSON.stringify(key);
}

function notify(id: string): void {
  for (const watcher of watchers.get(id) ?? []) watcher();
}

/**
 * Watch one read. A screen subscribes to the key it asked for and re-renders when the answer
 * lands or when a refresh behind it fails, which is what a synchronous cache cannot do on its
 * own: a hook that only reads the cache once would sit on its loading state forever.
 */
export function watchRead(key: readonly unknown[], watcher: () => void): () => void {
  const id = idOf(key);
  const set = watchers.get(id) ?? new Set<() => void>();
  set.add(watcher);
  watchers.set(id, set);
  return () => {
    set.delete(watcher);
    if (!set.size) watchers.delete(id);
  };
}

export type ReadSnapshot<T> = {
  value?: Answer<T>;
  refreshing: boolean;
  /** The last refresh failed; `value` is the older answer that is still on screen. */
  failure?: Failure;
};

/** What the cache holds for a key right now, without starting anything. */
export function peekRead<T>(key: readonly unknown[]): ReadSnapshot<T> {
  const entry = entries.get(idOf(key)) as Entry | undefined;
  if (!entry) return { refreshing: false };
  return {
    value: entry.value as Answer<T>,
    refreshing: entry.refreshing,
    failure: entry.failure,
  };
}

function aborted(): DOMException {
  return new DOMException("The read was cancelled.", "AbortError");
}

/** Rejects as soon as the signal fires, instead of when the read happens to finish. */
function guarded<T>(pending: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return pending;
  if (signal.aborted) return Promise.reject(aborted());
  return new Promise<T>((resolve, reject) => {
    const stop = () => reject(aborted());
    signal.addEventListener("abort", stop, { once: true });
    pending.then(
      (value) => {
        signal.removeEventListener("abort", stop);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", stop);
        reject(error);
      },
    );
  });
}

/**
 * Writes an answer into the cache.
 *
 * A refresh that comes back as a failure does not replace the answer on screen: the older value
 * stays and the failure is recorded beside it, so the screen can say "this is old" instead of
 * throwing away a good list or pretending nothing happened.
 */
function store(id: string, answer: Answer<unknown>, refreshing: boolean): void {
  const previous = entries.get(id);
  if (refreshing && previous && answer.isErr()) {
    entries.set(id, {
      value: previous.value,
      at: previous.at,
      refreshing: false,
      failure: answer.error,
    });
  } else {
    entries.set(id, { value: answer, at: Date.now(), refreshing: false });
  }
  notify(id);
}

/** Runs a read, keeps one in flight per key, and writes the answer into the cache. */
function loadOnce<T>(
  id: string,
  load: () => Answer<T> | Promise<Answer<T>>,
  signal?: AbortSignal,
  refreshing = false,
) {
  const running = inflight.get(id);
  if (running) return guarded(running as Promise<Answer<T>>, signal);
  const answer = load();
  if (!(answer instanceof Promise)) {
    store(id, answer, refreshing);
    return answer;
  }
  const pending = answer.then(
    (value) => {
      if (!signal?.aborted) store(id, value, refreshing);
      inflight.delete(id);
      return value;
    },
    (error: unknown) => {
      inflight.delete(id);
      throw error;
    },
  );
  inflight.set(id, pending as Promise<Answer<unknown>>);
  return guarded(pending, signal);
}

/**
 * The read for `key`, from the cache when it is fresh, from the loader when it is not.
 * A stale entry is returned as it stands and refreshed in the background.
 */
export function readThrough<T>(
  key: readonly unknown[],
  load: () => Answer<T> | Promise<Answer<T>>,
  options: ReadOptions = {},
): Answer<T> | Promise<Answer<T>> {
  const id = idOf(key);
  const { staleTime = 0, signal } = options;
  if (signal?.aborted) return Promise.reject(aborted());
  const hit = entries.get(id) as Entry | undefined;
  if (hit) {
    if (Date.now() - hit.at < staleTime) return hit.value as Answer<T>;
    // Stale: the caller keeps what it has, marked as refreshing so the screen can fade it, while
    // the read behind it runs. A failure there is written beside the old answer and the screen is
    // told, rather than swallowed.
    entries.set(id, { ...hit, refreshing: true });
    notify(id);
    void Promise.resolve(loadOnce(id, load, signal, true)).catch(() => {});
    return hit.value as Answer<T>;
  }
  return loadOnce(id, load, signal);
}

/** Drops one key, or every key whose parts start with `prefix`. */
export function forgetReads(prefix?: readonly unknown[]) {
  if (!prefix) {
    entries.clear();
    return;
  }
  const head = idOf(prefix).slice(0, -1);
  for (const key of [...entries.keys()]) if (key.startsWith(head)) entries.delete(key);
}

/** Whether a key is being read right now, for a screen that wants to say so. */
export function isReading(key: readonly unknown[]): boolean {
  return inflight.has(idOf(key));
}
