import { err, type Result } from "../result/result";
import { failure, type Failure } from "../result/failure";

type Entry<V> = {
  promise: Promise<Result<V, Failure>>;
  controller: AbortController;
  subscribers: number;
};

/**
 * Two components asking for the same resource in the same tick must produce one
 * request, not two. The map holds the in-flight call until it settles.
 *
 * Cancellation is per subscriber: one screen leaving the route drops its own
 * interest, and the request is aborted only when nobody is left waiting. That
 * is the difference between "the list cancelled my product fetch" and correct
 * sharing.
 */
export function createInFlight<V>() {
  const entries = new Map<string, Entry<V>>();

  function detach(key: string, entry: Entry<V>) {
    entry.subscribers -= 1;
    if (entry.subscribers > 0) return;
    entries.delete(key);
    entry.controller.abort();
  }

  function attach(key: string, entry: Entry<V>, signal?: AbortSignal): Promise<Result<V, Failure>> {
    if (!signal) return entry.promise;
    if (signal.aborted) {
      detach(key, entry);
      return Promise.resolve(err(failure("cancelled", "The request was cancelled.")));
    }
    return new Promise<Result<V, Failure>>((resolve) => {
      const onAbort = () => {
        detach(key, entry);
        resolve(err(failure("cancelled", "The request was cancelled.")));
      };
      signal.addEventListener("abort", onAbort, { once: true });
      void entry.promise.then((result) => {
        signal.removeEventListener("abort", onAbort);
        resolve(result);
      });
    });
  }

  return {
    /** Number of requests currently in flight; used by tests and diagnostics. */
    size(): number {
      return entries.size;
    },
    run(
      key: string,
      start: (signal: AbortSignal) => Promise<Result<V, Failure>>,
      signal?: AbortSignal,
    ): Promise<Result<V, Failure>> {
      let entry = entries.get(key);
      if (!entry) {
        const controller = new AbortController();
        const promise = (async () => {
          try {
            return await start(controller.signal);
          } catch (thrown) {
            return err(failure("unknown", "Unexpected failure.", { cause: thrown }));
          } finally {
            if (entries.get(key)?.controller === controller) entries.delete(key);
          }
        })();
        entry = { promise, controller, subscribers: 0 };
        entries.set(key, entry);
      }
      entry.subscribers += 1;
      return attach(key, entry, signal);
    },
  };
}
