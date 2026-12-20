/**
 * The demo snapshot store. IndexedDB holds the snapshot because a 5,000-product snapshot is a
 * few megabytes and localStorage cannot keep two copies of it; localStorage is the fallback for
 * environments without IndexedDB (and is where an older snapshot is read from once).
 */
export const snapshotDbName = "kelancare";
export const snapshotStoreName = "snapshots";
export const snapshotKey = "shop";
export const previousSnapshotKey = "shop.previous";
export const brokenSnapshotKey = "shop.broken";

export function hasIndexedDb(): boolean {
  try {
    return typeof indexedDB !== "undefined" && !!indexedDB;
  } catch {
    return false;
  }
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(snapshotDbName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(snapshotStoreName)) {
        db.createObjectStore(snapshotStoreName);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readSnapshot(name: string): Promise<string | null> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction(snapshotStoreName, "readonly").objectStore(snapshotStoreName).get(name);
    request.onsuccess = () => resolve(typeof request.result === "string" ? request.result : null);
    request.onerror = () => reject(request.error);
  });
}

export async function writeSnapshot(name: string, value: string): Promise<void> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(snapshotStoreName, "readwrite");
    transaction.objectStore(snapshotStoreName).put(value, name);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}
