import { defaultSuppliers, type Supplier } from "../../domain/suppliers";
import { DEMO_SEED } from "./seed_value";
import { chance, createRng, int, pick, shuffle } from "./rng";

/**
 * The supplier roster the demo marketplace is generated against. The four core suppliers keep
 * their real identities exactly as the model defines them; every further supplier the model's
 * registry carries gets a plausible Egyptian dental or medical distributor name invented from
 * the seed, so one seed always produces the same roster.
 *
 * The generator never hardcodes the roster: it takes the ids the model hands it and fills them
 * in here.
 */
export type DemoSeller = Omit<Supplier, "id"> & { id: string };

export const coreSupplierIds = [
  "kelancare-supply",
  "nile-supply",
  "cairo-dental",
  "delta-dental",
] as const;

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

/**
 * Every supplier the model's registry names, filled in: the core four untouched, the rest named
 * from the place and trade lists above. Deterministic for a given seed and id order.
 */
export function demoSellerRoster(ids: readonly string[], seed = DEMO_SEED): DemoSeller[] {
  const rng = createRng(seed ^ 0x5eed);
  const core = new Map<string, Supplier>(
    defaultSuppliers().map((supplier) => [String(supplier.id), supplier]),
  );
  const invented = ids.filter((id) => !core.has(id));
  const combos = places.flatMap(([place, placeAr]) =>
    trades.map(([trade, tradeAr]) => ({ place, placeAr, trade, tradeAr })),
  );
  const pool = shuffle(rng, combos).slice(0, Math.max(invented.length, 0));
  const used = new Set<string>();
  const sellers: DemoSeller[] = [];
  for (const id of ids) {
    const known = core.get(id);
    if (known) {
      sellers.push(known);
      continue;
    }
    const combo = pool.pop() ?? pick(rng, combos);
    let name = `${combo.place} ${combo.trade}`;
    let index = 2;
    while (used.has(name.toLowerCase())) name = `${combo.place} ${combo.trade} ${index++}`;
    used.add(name.toLowerCase());
    const fee = chance(rng, 0.4) ? int(rng, 2000, 7500) : undefined;
    const prepDays = int(rng, 1, 4);
    const returnWindowDays = pick(rng, [7, 10, 14, 21]);
    sellers.push({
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
  return sellers;
}

/** The supplier id the app derives from a generated name, when a registry needs one. */
export const demoSellerId = (name: string) => slug(name);
