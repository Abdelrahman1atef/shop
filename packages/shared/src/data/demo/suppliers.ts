import {
  builtInSupplierIds,
  defaultSuppliers,
  supplierRegistry,
  type Supplier,
} from "../../domain/suppliers";
import { DEMO_SEED } from "./seed_value";
import { chance, createRng, int, pick, shuffle } from "./rng";

/**
 * The supplier roster the demo marketplace is generated against.
 *
 * The four built-in suppliers keep their exact model identities. Every further supplier is an
 * invented but plausible Egyptian dental or medical distributor, named deterministically from
 * the seed, and handed to the model through `supplierRegistry(extra)` so the registry stays the
 * single source of truth for who may sell.
 */
export const coreSupplierCount = builtInSupplierIds.length;

const places: [string, string][] = [
  ["Cairo", "القاهرة"],
  ["Giza", "الجيزة"],
  ["Alexandria", "الإسكندرية"],
  ["Mansoura", "المنصورة"],
  ["Tanta", "طنطا"],
  ["Zagazig", "الزقازيق"],
  ["Port Said", "بورسعيد"],
  ["Suez", "السويس"],
  ["Ismailia", "الإسماعيلية"],
  ["Damietta", "دمياط"],
  ["Fayoum", "الفيوم"],
  ["Beni Suef", "بني سويف"],
  ["Minya", "المنيا"],
  ["Sohag", "سوهاج"],
  ["Qena", "قنا"],
  ["Luxor", "الأقصر"],
  ["Aswan", "أسوان"],
  ["Hurghada", "الغردقة"],
  ["Sharm El Sheikh", "شرم الشيخ"],
  ["Nasr City", "مدينة نصر"],
  ["Maadi", "المعادي"],
  ["Heliopolis", "مصر الجديدة"],
  ["Zamalek", "الزمالك"],
  ["6th of October", "السادس من أكتوبر"],
];

const trades: [string, string][] = [
  ["Dental Supply", "للمستلزمات السنية"],
  ["Medical Supplies", "للمستلزمات الطبية"],
  ["Dental Depot", "لمستودعات الأسنان"],
  ["Surgical Trading", "للتجارة الجراحية"],
  ["Dental Trading", "لتجارة الأسنان"],
  ["Medical Distribution", "لتوزيع المستلزمات الطبية"],
];

const areas = [
  "Cairo & Giza",
  "Greater Cairo",
  "Cairo & the Delta",
  "Nile Delta",
  "Alexandria & the coast",
  "Upper Egypt",
] as const;

const policies = [
  "Sealed packs only",
  "Request a pickup",
  "Contact the store first",
  "Same-day dispatch",
] as const;

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** The supplier id a generated name becomes. */
export const demoSellerId = (name: string) => slug(name);

/**
 * The suppliers a demo marketplace of `count` sellers needs, built-ins included and first.
 * Deterministic: the same count and seed always give the same roster.
 */
export function demoSellers(count: number, seed = DEMO_SEED): Supplier[] {
  const wanted = Math.max(coreSupplierCount, count);
  const rng = createRng(seed ^ 0x5eed);
  const combos = shuffle(
    rng,
    places.flatMap(([place, placeAr]) =>
      trades.map(([trade, tradeAr]) => ({ place, placeAr, trade, tradeAr })),
    ),
  );
  const extra: Supplier[] = [];
  const used = new Set<string>();
  for (const combo of combos) {
    if (coreSupplierCount + extra.length >= wanted) break;
    const name = `${combo.place} ${combo.trade}`;
    const id = demoSellerId(name);
    if (used.has(id)) continue;
    used.add(id);
    const fee = chance(rng, 0.4) ? int(rng, 2000, 7500) : undefined;
    const prepDays = int(rng, 1, 4);
    const returnWindowDays = pick(rng, [7, 10, 14, 21]);
    extra.push({
      id,
      name,
      ar: `${combo.placeAr} ${combo.tradeAr}`,
      initials: name
        .split(" ")
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join(""),
      fee,
      prepDays,
      rating: Number((4.3 + rng() * 0.7).toFixed(1)),
      area: pick(rng, areas),
      policy: pick(rng, policies),
      returnWindowDays,
      returnPolicy: `Unopened items within ${returnWindowDays} days of delivery.`,
    });
  }
  return supplierRegistry(extra);
}

/** The four built-in suppliers, for anything that needs them without a roster. */
export const coreSellers = defaultSuppliers;
