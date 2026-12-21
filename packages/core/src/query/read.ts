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
type Entry = { value: Answer<unknown>; at: number };

const entries = new Map<string, Entry>();
const inflight = new Map<string, Promise<Answer<unknown>>>();

export type ReadOptions = {
  /** How long an answer stays fresh. Zero re-reads on every mount. */
  staleTime?: number;
  /** Aborts the caller's wait when the screen it was for is gone. */
  signal?: AbortSignal;
};

function idOf(key: readonly unknown[]): string {
  return JSON.stringify(key);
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

/** Runs a read, keeps one in flight per key, and writes the answer into the cache. */
function loadOnce<T>(id: string, load: () => Answer<T> | Promise<Answer<T>>, signal?: AbortSignal) {
  const running = inflight.get(id);
  if (running) return guarded(running as Promise<Answer<T>>, signal);
  const answer = load();
  if (!(answer instanceof Promise)) {
    entries.set(id, { value: answer, at: Date.now() });
    return answer;
  }
  const pending = answer.then(
    (value) => {
      if (!signal?.aborted) entries.set(id, { value, at: Date.now() });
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
    // Stale: the caller keeps what it has while the read behind it is refreshed. A rejection
    // there is not the caller's to handle; the next fresh read reports it.
    void Promise.resolve(loadOnce(id, load, signal)).catch(() => {});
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
