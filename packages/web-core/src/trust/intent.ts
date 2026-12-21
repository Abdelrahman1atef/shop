import { failure } from "../result/failure";

/**
 * One immutable intent id per attempt.
 *
 * A retry of the same attempt must carry the same id, so the server can tell
 * "the same order, sent twice" from "two orders". A new attempt gets a new id.
 * Storing it in sessionStorage is what makes it survive the reload in the
 * middle of a payment redirect: the browser comes back, finds the id it already
 * sent, and asks about that attempt instead of starting a second one.
 */
export type IntentStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function defaultStorage(): IntentStorage | undefined {
  try {
    return typeof sessionStorage === "undefined" ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
}

function defaultRandom(): string {
  const cryptoRef = (globalThis as unknown as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoRef?.randomUUID) return cryptoRef.randomUUID();
  return `intent-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function newIntentId(random: () => string = defaultRandom): string {
  return random();
}

export type IntentStore = {
  current(scope: string): string;
  rotate(scope: string): string;
  clear(scope: string): void;
  /** Runs one attempt with a stable id; a throw leaves the id in place. */
  withIntent<T>(scope: string, run: (id: string) => Promise<T>): Promise<T>;
};

export function createIntentStore(
  options: { storage?: IntentStorage; newId?: () => string; namespace?: string } = {},
): IntentStore {
  const storage = options.storage ?? defaultStorage();
  const newId = options.newId ?? newIntentId;
  const namespace = options.namespace ?? "intent";
  const memory = new Map<string, string>();
  const keyOf = (scope: string) => `${namespace}.${scope}`;

  function read(scope: string): string | undefined {
    const key = keyOf(scope);
    const stored = storage?.getItem(key);
    if (stored) return stored;
    return memory.get(key);
  }

  function write(scope: string, id: string) {
    const key = keyOf(scope);
    memory.set(key, id);
    storage?.setItem(key, id);
  }

  return {
    current(scope) {
      const existing = read(scope);
      if (existing) return existing;
      const id = newId();
      write(scope, id);
      return id;
    },
    rotate(scope) {
      const id = newId();
      write(scope, id);
      return id;
    },
    clear(scope) {
      memory.delete(keyOf(scope));
      storage?.removeItem(keyOf(scope));
    },
    async withIntent(scope, run) {
      const id = this.current(scope);
      return run(id);
    },
  };
}

export type RetrySafeOptions = {
  intentId: string;
  attempts?: number;
  /** A retry is only safe when the server can recognise the repeat. */
  isRetryable?: (error: unknown) => boolean;
  wait?: (attempt: number) => Promise<void>;
};

/**
 * Retries a mutation with the same intent id every time. Without the id this
 * helper would be a way to create two orders, so it refuses to run without one.
 */
export async function retrySafe<T>(run: (intentId: string) => Promise<T>, options: RetrySafeOptions): Promise<T> {
  if (!options.intentId) throw new Error("web-core: retrySafe needs an intent id.");
  const attempts = Math.max(1, options.attempts ?? 1);
  const wait =
    options.wait ?? ((attempt: number) => new Promise<void>((resolve) => setTimeout(resolve, 100 * attempt)));
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await run(options.intentId);
    } catch (thrown) {
      lastError = thrown;
      const retryable = options.isRetryable?.(thrown) ?? false;
      if (!retryable || attempt === attempts) break;
      await wait(attempt);
    }
  }
  throw lastError;
}

/** The failure a caller gets when it cannot know whether the write landed. */
export function unknownOutcome(intentId: string) {
  return failure("timeout", "The result of this attempt is unknown; check before trying again.", {
    requestId: intentId,
  });
}
