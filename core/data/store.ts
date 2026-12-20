import { shopSchema, type Shop } from "../domain/shop";
import { apply, ShopError, type Action } from "../application/commands";
import { samplePages } from "./pages";
import { seed, sampleCategories } from "./seed";
const key = "dentora.demo.v1";
const listeners = new Set<() => void>();
let last: string | null = null;
let current = seed();
let warning = "";
function read() {
  try {
    const raw = localStorage.getItem(key);
    if (raw === last) return;
    if (raw === null) current = seed();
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
      current = shopSchema.parse({
        categories: sampleCategories(),
        proposals: [],
        accent: "Ocean",
        ...data,
        pages: { ...samplePages(), ...data.pages },
      });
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
  send(action: Action | "reset", expected: Shop) {
    read();
    if (action !== "reset" && expected !== current) {
      emit();
      throw new ShopError("This item changed. Please reopen it.");
    }
    const next = action === "reset" ? seed() : apply(current, action);
    try {
      const raw = JSON.stringify(next);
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
