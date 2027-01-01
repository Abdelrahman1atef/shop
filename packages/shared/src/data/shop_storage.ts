import { shopSchema, type Shop } from "../domain/shop";
import { failure, type Failure } from "@shop/core/result/failure";
import { apply, ShopError, type Action } from "./shop_commands";
import { migrate, type MigrationReport } from "./migration/migrate";
import { samplePages } from "./pages";
import { seed, sampleCategories } from "./seed";
import { previousShopStorageKey, previewStorageKey, shopStorageKey } from "./storage_keys";
import { demoInstalling } from "./demo/pending";
import {
  brokenSnapshotKey,
  hasIndexedDb,
  previousSnapshotKey,
  readSnapshot,
  snapshotKey,
  writeSnapshot,
} from "./snapshot_db";
const key = shopStorageKey;
const idb = hasIndexedDb();
const listeners = new Set<() => void>();
let last: string | null = null;
let current = migrate(seed()).shop;
/** False until the IndexedDB snapshot has been read, so nothing writes over it unseen. */
let ready = !idb;
let warning = "";
/** Set when a stored payload could not be read, so the admin can see the copy was kept. */
let damaged: "kept" | "lost" | null = null;
let report: MigrationReport | null = null;
/** Set when the catalogue could not be read at boot, so the store says so instead of showing samples. */
let problem: Failure | null = null;
/** What the boot asks the store to run again when the person presses retry. */
let retryHook: (() => void) | null = null;

/** The preview's own snapshot, read as plain JSON so the store never imports that feature. */
function previewSnapshot() {
  try {
    const raw = localStorage.getItem(previewStorageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function migrated(snapshot: Shop): Shop {
  const migration = migrate(snapshot, previewSnapshot());
  report = migration.report;
  return migration.shop;
}
function read() {
  if (idb) return;
  try {
    const raw = localStorage.getItem(key);
    if (raw === last) return;
    if (raw === null) current = migrated(seed());
    else {
      const data = JSON.parse(raw);
      if (data.delivery && !data.delivery.id) data.delivery.id = "legacy";
      if (!data.banners) {
        const samples = seed();
        for (const p of data.products ?? []) {
          const sample = samples.products.find((s) => s.id === p.id);
          if (
            sample?.pack &&
            p.version === 1 &&
            p.name === sample.name &&
            p.price === sample.price
          )
            p.pack = sample.pack;
        }
        for (const lang of ["ar", "en"] as const) {
          const privacy = data.pages?.privacy?.[lang];
          const newBody = samples.pages.privacy[lang].body;
          const oldBody = newBody
            .replace(
              "delivery details, saved locations, listings, uploaded images",
              "listings, uploaded product images",
            )
            .replace(
              "وبيانات التوصيل والمواقع المحفوظة والمنتجات والصور المرفوعة",
              "والمنتجات وصورها المرفوعة",
            );
          if (privacy?.body === oldBody) privacy.body = newBody;
          const about = data.pages?.about?.[lang];
          if (
            about?.intro ===
            samples.pages.about[lang].intro
              .replace("Kelancare", "Dentora")
              .replace("كيلان كير", "دنتورا")
          )
            about.intro = samples.pages.about[lang].intro;
        }
      }
      current = migrated(
        shopSchema.parse({
          categories: sampleCategories(),
          proposals: [],
          accent: "Ocean",
          ...data,
          pages: { ...samplePages(), ...data.pages },
        }),
      );
    }
    last = raw;
    warning = "";
  } catch {
    warning = "Local storage unavailable. Changes are temporary.";
  }
}
read();

/** Loads the snapshot from IndexedDB, or carries an older localStorage one across. */
async function hydrate() {
  if (!idb) return;
  try {
    let raw = await readSnapshot(snapshotKey);
    if (raw === null) {
      // First load on the new store: take the localStorage snapshot, if there is one.
      const legacy = localStorage.getItem(key);
      if (legacy !== null) {
        raw = legacy;
        await writeSnapshot(snapshotKey, legacy);
        // Removed once copied, so it cannot be carried across a second time.
        localStorage.removeItem(key);
      }
    }
    if (raw !== null) await loadRaw(raw);
  } catch {
    warning = "Saved data could not be read. Changes are temporary.";
  } finally {
    ready = true;
    emit();
  }
}

/**
 * Takes a stored snapshot. A payload that cannot be parsed is kept under its own key and
 * reported as damaged, so the data is not silently replaced by the samples.
 */
async function loadRaw(raw: string) {
  if (raw === last) return;
  // The snapshot as it was before the migration is what makes the migration reversible, so it
  // is kept before anything is applied. Awaited, so a store that refuses the copy says so here
  // instead of failing unseen.
  try {
    if (idb) await writeSnapshot(previousSnapshotKey, raw);
    else localStorage.setItem(previousShopStorageKey, raw);
  } catch {
    /* keeping the previous copy is best effort */
  }
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    // A payload that is not JSON at all is the damaged case: it is kept and the samples show.
    await keepBroken(raw);
    return;
  }
  try {
    if (data.delivery && !data.delivery.id) data.delivery.id = "legacy";
    /*
     * An empty catalogue is a store with nothing in it, not a damaged snapshot, so it has to
     * survive the parse. A cart line whose product is gone cannot survive it, so those lines go
     * with the catalogue they belonged to; everything else about the store is untouched.
     */
    if (Array.isArray(data.products)) {
      /*
       * The schema requires every cart line, saved product and recently-viewed entry to name
       * something the store still holds, so anything the catalogue no longer carries goes with
       * it. That is what a catalogue replaced by the API's looks like on a browser that was
       * holding the demo one: the products are gone, and a cart line pointing at one would throw
       * on the first write instead of loading.
       */
      const listings = new Set<string>(data.products.map((p: { id: string }) => p.id));
      for (const bundle of Array.isArray(data.bundles) ? data.bundles : [])
        listings.add(bundle.id);
      if (Array.isArray(data.cart))
        data.cart = data.cart.filter((line: { id: string }) => listings.has(line.id));
      if (Array.isArray(data.saved))
        data.saved = data.saved.filter((id: string) => listings.has(id));
      if (Array.isArray(data.recentlyViewed))
        data.recentlyViewed = data.recentlyViewed.filter((id: string) => listings.has(id));
      if (data.products.length === 0 && Array.isArray(data.bundles)) data.bundles = [];
      /*
       * The schema also checks that every offer names a seller the store has a record of, and
       * that a bundle is made of offers the catalogue holds. A record whose products were
       * replaced by the API's while its supplier book and bundles stayed the demo's fails on
       * exactly that - which is how a first load in API mode ended up as the samples plus a
       * "damaged" bar. Both go with the catalogue they belonged to.
       */
      const registered = new Set(
        (Array.isArray(data.suppliers) ? data.suppliers : []).map((row: { id: string }) => row.id),
      );
      const strangers = data.products.some((p: { offers?: { supplier: string }[] }) =>
        (p.offers ?? []).some((offer) => !registered.has(offer.supplier)),
      );
      if (strangers) data.suppliers = [];
      if (Array.isArray(data.bundles) && strangers) data.bundles = [];
    }
    /*
     * Banners are the store's own artwork. A store that has none keeps the shell it is drawn in
     * rather than being called damaged, so the missing key falls back to the sample banners.
     */
    if (Array.isArray(data.banners) && data.banners.length === 0) delete data.banners;
    current = migrated(
      shopSchema.parse({
        categories: sampleCategories(),
        proposals: [],
        accent: "Ocean",
        ...data,
        pages: { ...samplePages(), ...data.pages },
      }),
    );
    last = raw;
    warning = "";
  } catch (error) {
    /*
     * A payload the store cannot read is replaced by the samples. That used to happen in
     * silence, which is how a first load in API mode spent an evening looking like a data
     * problem nobody could see: the bar said "damaged" and nothing said what failed.
     */
    console.warn("[store] the saved snapshot could not be read; the samples are showing", error);
    await keepBroken(raw);
    return;
  }
  emit();
}

/** Keeps a payload that could not be taken, so the samples are never a silent replacement. */
async function keepBroken(raw: string) {
  damaged = "lost";
  try {
    if (idb) await writeSnapshot(brokenSnapshotKey, raw);
    else localStorage.setItem(`${key}.broken`, raw);
    damaged = "kept";
  } catch {
    /* the copy is best effort; the admin still hears that a payload was unreadable */
  }
  warning = "Saved data is damaged. It was kept for recovery and the samples are showing.";
  emit();
}

if (idb) void hydrate();

function emit() {
  listeners.forEach((f) => f());
}
window.addEventListener("storage", (event) => {
  if (idb) return;
  if (event.key === key || event.key === null) {
    read();
    emit();
  }
});

// IndexedDB fires no storage event, so another tab's write is picked up when this tab is
// looked at again.
if (idb && typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    void readSnapshot(snapshotKey).then((raw) => {
      if (raw !== null) void loadRaw(raw);
    });
  });
}
export const store = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  snapshot: () => current,
  /**
   * False until the stored snapshot has been read into memory, and while a first visit is still
   * generating the demo dataset: the sample is not a state worth painting if it is about to be
   * replaced by the catalogue.
   */
  ready: () => ready && !demoInstalling(),
  /**
   * The store could not open: the catalogue it reads from the API did not answer. Reported as
   * the session's own error, so the gate shows the store's unavailable copy with a retry rather
   * than a catalogue of samples that are not real.
   */
  fail: (message: string) => {
    problem = failure("unavailable", message);
    emit();
  },
  failure: () => problem,
  /** The retry the error state offers: clear the failure and run the boot again. */
  onRetry: (fn: () => void) => {
    retryHook = fn;
  },
  retry: () => {
    problem = null;
    emit();
    retryHook?.();
  },
  /** Asks every listener to read the session again, for a state that changed outside the store. */
  refresh: () => emit(),
  warning: () => warning,
  /**
   * "kept" when an unreadable payload was copied under the broken key, "lost" when even that
   * copy failed, null when nothing was damaged. Recovery is manual either way.
   */
  damaged: () => damaged,
  /** The last migration's report, including every conflict it flagged for review. */
  migration: () => report,
  send(action: Action | "reset", expected: Shop) {
    // Writing before the stored snapshot is in memory would replace it with the seed.
    if (!ready) throw new ShopError("The shop is still loading. Try again in a moment.");
    read();
    if (action !== "reset" && expected !== current) {
      emit();
      throw new ShopError("This item changed. Please reopen it.");
    }
    // Reset returns to the post-migration baseline: the seed, then the migration on top of it.
    const next =
      action === "reset" ? migrated(seed()) : apply(current, action);
    try {
      const raw = JSON.stringify(next);
      // Keep the snapshot being replaced, which is what makes a migration reversible.
      if (idb) {
        const previous = JSON.stringify(current);
        void writeSnapshot(previousSnapshotKey, previous).catch(() => {
          warning = "Saved data could not be stored. Changes are temporary.";
        });
        void writeSnapshot(snapshotKey, raw).catch(() => {
          warning = "Saved data could not be stored. Changes are temporary.";
        });
      } else {
        localStorage.setItem(previousShopStorageKey, JSON.stringify(current));
        localStorage.setItem(key, raw);
      }
      last = raw;
      warning = "";
    } catch (error) {
      if (error instanceof DOMException && error.name === "QuotaExceededError")
        throw new ShopError("Storage is full. No changes were saved.");
      warning = "Local storage unavailable. Changes are temporary.";
    }
    current = next;
    emit();
  },
};
