import { toFailure } from "../result/error_handler";
import type { Failure } from "../result/failure";
import { err, ok, type Result } from "../result/result";

/**
 * A tiny persistence interface, so the cache does not know whether it is
 * writing to memory, localStorage or IndexedDB. Each adapter is allowed to
 * fail: a browser in private mode or with a full quota must degrade to an
 * in-memory cache, never crash a screen.
 */
export type Persistence = {
  read(key: string): Promise<unknown>;
  write(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
};

/**
 * Credentials, tokens and personal data never belong in a browser store, in a
 * URL or in IndexedDB. This is the runtime half of that rule: a key that looks
 * like a secret is refused before anything is written.
 */
const SENSITIVE = /(token|secret|password|passwd|credential|auth|cookie|session|card|cvv|ssn|iban)/i;

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE.test(key);
}

export function createMemoryPersistence(): Persistence & { size(): number } {
  const map = new Map<string, unknown>();
  return {
    async read(key) {
      return map.get(key);
    },
    async write(key, value) {
      map.set(key, value);
    },
    async remove(key) {
      map.delete(key);
    },
    async keys() {
      return [...map.keys()];
    },
    size() {
      return map.size;
    },
  };
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

function storage(): StorageLike | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

export function createLocalStoragePersistence(namespace: string, store?: StorageLike): Persistence {
  const prefix = `${namespace}.`;
  const target = store ?? storage();
  const prefixOf = (key: string) => `${prefix}${key}`;
  return {
    async read(key) {
      if (!target) return undefined;
      const raw = target.getItem(prefixOf(key));
      if (raw === null) return undefined;
      try {
        return JSON.parse(raw) as unknown;
      } catch {
        target.removeItem(prefixOf(key));
        return undefined;
      }
    },
    async write(key, value) {
      if (!target) return;
      target.setItem(prefixOf(key), JSON.stringify(value));
    },
    async remove(key) {
      target?.removeItem(prefixOf(key));
    },
    async keys() {
      if (!target) return [];
      const out: string[] = [];
      for (let index = 0; index < target.length; index += 1) {
        const key = target.key(index);
        if (key && key.startsWith(prefix)) out.push(key.slice(prefix.length));
      }
      return out;
    },
  };
}

type IdbFactory = { open(name: string, version?: number): IDBOpenDBRequest };

function indexedDb(): IdbFactory | undefined {
  try {
    return typeof indexedDB === "undefined" ? undefined : (indexedDB as unknown as IdbFactory);
  } catch {
    return undefined;
  }
}

/**
 * IndexedDB for the things localStorage cannot hold: a catalogue snapshot is
 * megabytes, and localStorage would throw at 5. When IndexedDB is missing the
 * adapter says so through a failure, and the cache keeps working in memory.
 */
export function createIndexedDbPersistence(options: {
  database: string;
  store: string;
  factory?: IdbFactory;
}): Persistence {
  const factory = options.factory ?? indexedDb();
  let opened: Promise<IDBDatabase> | undefined;

  function open(): Promise<IDBDatabase> {
    if (!factory) return Promise.reject(new Error("IndexedDB is not available."));
    if (opened) return opened;
    opened = new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(options.database, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(options.store)) db.createObjectStore(options.store);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed."));
    });
    return opened;
  }

  function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest): Promise<T> {
    return open().then(
      (db) =>
        new Promise<T>((resolve, reject) => {
          const transaction = db.transaction(options.store, mode);
          const request = work(transaction.objectStore(options.store));
          request.onsuccess = () => resolve(request.result as T);
          request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
        }),
    );
  }

  return {
    read: (key) => run<unknown>("readonly", (store) => store.get(key)),
    write: async (key, value) => {
      await run<unknown>("readwrite", (store) => store.put(value, key));
    },
    remove: async (key) => {
      await run<unknown>("readwrite", (store) => store.delete(key));
    },
    keys: () => run<string[]>("readonly", (store) => store.getAllKeys() as unknown as IDBRequest),
  };
}

/** Wraps a persistence adapter so a failure is reported, never thrown. */
export function safePersistence(inner: Persistence): Persistence & { lastFailure(): Failure | undefined } {
  let last: Failure | undefined;
  async function guard<T>(work: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await work();
    } catch (thrown) {
      last = toFailure(thrown);
      return fallback;
    }
  }
  return {
    read: (key) => guard(() => inner.read(key), undefined),
    write: (key, value) => guard(async () => inner.write(key, value), undefined),
    remove: (key) => guard(async () => inner.remove(key), undefined),
    keys: () => guard(() => inner.keys(), []),
    lastFailure: () => last,
  };
}

/** Refuses to persist a key that looks like a secret. */
export function persistable(key: string): Result<string, Failure> {
  if (isSensitiveKey(key)) {
    return err({
      code: "validation",
      message: `Refusing to persist "${key}": it looks like a secret.`,
    });
  }
  return ok(key);
}
