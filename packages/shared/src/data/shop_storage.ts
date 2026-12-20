import { shopSchema, type Shop } from "../domain/shop";
import { apply, ShopError, type Action } from "./shop_commands";
import { migrate, type MigrationReport } from "./migration/migrate";
import { samplePages } from "./pages";
import { seed, sampleCategories } from "./seed";
import { previousShopStorageKey, previewStorageKey, shopStorageKey } from "./storage_keys";
const key = shopStorageKey;
const listeners = new Set<() => void>();
let last: string | null = null;
let current = migrate(seed()).shop;
let warning = "";
let report: MigrationReport | null = null;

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
function emit() {
  listeners.forEach((f) => f());
}
window.addEventListener("storage", (event) => {
  if (event.key === key || event.key === null) {
    read();
    emit();
  }
});
export const store = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  snapshot: () => current,
  warning: () => warning,
  /** The last migration's report, including every conflict it flagged for review. */
  migration: () => report,
  send(action: Action | "reset", expected: Shop) {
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
      if (typeof localStorage !== "undefined")
        localStorage.setItem(previousShopStorageKey, JSON.stringify(current));
      localStorage.setItem(key, raw);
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
