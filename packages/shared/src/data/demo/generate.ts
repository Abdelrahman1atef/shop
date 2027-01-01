import { defaultBanners, type Category, type Order, type Product, type Shop } from "../../domain/shop";
import { sampleZones } from "../../domain/delivery";
import type { Supplier, SupplierId } from "../../domain/suppliers";
import { offerId, type Offer } from "../../domain/offers";
import { aggregateStage, deliveryFee, type Shipment, type ShipmentItem } from "../../domain/shipments";
import type { Bundle } from "../../domain/bundles";
import { samplePages } from "../pages";
import { defaultHome } from "../../domain/home";
import { sampleCategories } from "../seed";
import {
  blueprint,
  categoryShare,
  configurations,
  extraBrands,
  packLadder,
  qualifiers,
  specsFor,
  type Line,
} from "./blueprint";
import { demoSellers } from "./suppliers";
import { DEMO_PRODUCTS, DEMO_SEED, DEMO_TODAY } from "./seed_value";
import { chance, createRng, int, pick, pricePoint, shuffle, weighted, type Rng } from "./rng";
import { arabicOption } from "../../domain/option_arabic";
import type { Review } from "../../domain/ratings";

export { DEMO_PRODUCTS, DEMO_SEED, DEMO_TODAY };

/** How many suppliers the demo marketplace simulates: the four built-in ones and 96 more. */
export const DEMO_SELLERS = 100;

export type DemoOptions = { products?: number; seed?: number; today?: string; suppliers?: number };

/** Which supplier leads a product: the four built-in stores carry most of the catalogue. */
const builtInLead: Record<string, number> = {
  "kelancare-supply": 15,
  "nile-supply": 13,
  "cairo-dental": 9,
  "delta-dental": 8,
};

function leadWeights(sellers: Supplier[]): [string, number][] {
  const others = sellers.filter((seller) => !(seller.id in builtInLead)).length || 1;
  return sellers.map((seller) => [seller.id, builtInLead[seller.id] ?? 55 / others]);
}

/** How a rival supplier prices the same master product against the lead offer. */
const rivalMarkup: [number, number][] = [
  [0.93, 0.97],
  [0.98, 1.04],
  [1.05, 1.18],
];

type Draft = {
  category: Category;
  line: Line;
  brand: string;
  name: string;
  ar: string;
  variant?: string;
  packSize?: number;
  packDiscount?: number;
  priceEgp: number;
  stock: number;
  status: Product["status"];
  sales: number;
  onOffer: boolean;
  pack?: { size: number; egp: number; original?: number };
};

/**
 * Every SKU this category can offer: line × qualifier × brand × variant × pack. Each combination
 * has its own name, so nothing is ever a renamed copy of another listing.
 */
function poolFor(category: Category): Omit<Draft, "priceEgp" | "stock" | "status" | "sales" | "onOffer" | "pack">[] {
  const pool: Omit<Draft, "priceEgp" | "stock" | "status" | "sales" | "onOffer" | "pack">[] = [];
  const seen = new Set<string>();
  const ladder = packLadder[category];
  const configuration = configurations[category];
  for (const line of blueprint[category]) {
    const packs: (number | undefined)[] = line.pack
      ? [undefined, ...line.pack.sizes]
      : ladder
        ? [undefined, ...ladder]
        : [undefined];
    const discount = line.pack?.discount ?? 0.9;
    for (const [qualifier, qualifierAr] of qualifiers[category]) {
      // "Flowable Flowable Composite" is not a product.
      if (line.noun.toLowerCase().includes(qualifier.toLowerCase())) continue;
      const brands = [...new Set([...line.brands, ...(extraBrands[category] ?? [])])];
      const impliesPack = /clinic|refill/i.test(qualifier);
      for (const brand of brands) {
        const variants: (string | undefined)[] = line.variant ? line.variant.values : [undefined];
        const settings: (string | undefined)[] = configuration ? configuration.values : [undefined];
        // A qualifier that says "pack" only exists where the line really is packed.
        const choices: (number | undefined)[] = impliesPack
          ? [line.pack?.sizes[0] ?? ladder?.[0]]
          : packs;
        if (impliesPack && choices[0] === undefined) continue;
        for (const variant of variants) {
          for (const setting of settings) {
            for (const packSize of choices) {
              // A "clinic pack" or "refill" qualifier is a pack, so it must carry one; the name
              // already says so and never repeats it as a suffix.
              const packed = packSize !== undefined;
              // The brand is part of the name, as it is on a real shelf, and it is what makes
              // two brands of the same line two listings rather than one.
              const name = [brand, qualifier, line.noun, variant, setting].filter(Boolean).join(" ");
              // The Arabic name is composed from Arabic words only: the variant and the setting
              // are option values, so they go through the same vocabulary the UI reads.
              const ar = [
                brand,
                qualifierAr,
                line.nounAr,
                variant && arabicOption(variant),
                setting && arabicOption(setting),
              ]
                .filter(Boolean)
                .join(" ");
              const suffix = packed && !impliesPack ? ` • Pack of ${packSize}` : "";
              const suffixAr =
                packed && !impliesPack
                  ? ` • عبوة ${new Intl.NumberFormat("ar-EG").format(packSize)}`
                  : "";
              const full = `${name}${suffix}`;
              const fullAr = `${ar}${suffixAr}`;
              if (seen.has(full)) continue;
              seen.add(full);
              pool.push({
                category,
                line,
                brand,
                name: full,
                ar: fullAr,
                variant,
                packSize: packed ? packSize : undefined,
                packDiscount: discount,
              });
            }
          }
        }
      }
    }
  }
  return pool;
}

/**
 * Every SKU the blueprint can supply, across all categories, deduped globally: a line that
 * appears in two categories still yields one listing per combination, never a collision.
 */
export function demoCatalogue(): Omit<Draft, "priceEgp" | "stock" | "status" | "sales" | "onOffer" | "pack">[] {
  const seen = new Set<string>();
  const catalogue: Omit<Draft, "priceEgp" | "stock" | "status" | "sales" | "onOffer" | "pack">[] = [];
  for (const category of Object.keys(blueprint) as Category[]) {
    for (const row of poolFor(category)) {
      if (seen.has(row.name)) continue;
      seen.add(row.name);
      catalogue.push(row);
    }
  }
  return catalogue;
}

/** What each category can actually supply, so a size is never filled with duplicates. */
export function demoCapacity(): Record<Category, number> {
  const capacity = {} as Record<Category, number>;
  for (const category of Object.keys(blueprint) as Category[]) capacity[category] = 0;
  for (const row of demoCatalogue()) capacity[row.category] += 1;
  return capacity;
}

/**
 * Shares the requested size across the categories by weight, capping any category at what it can
 * supply and passing the difference to the categories that still have room.
 */
function allocate(total: number, capacity: Record<Category, number>): Record<Category, number> {
  const categories = Object.keys(capacity) as Category[];
  const room = categories.reduce((sum, category) => sum + capacity[category], 0);
  if (total > room) {
    throw new Error(
      `The demo catalogue can hold ${room} distinct products at these blueprint sizes, not ${total}.`,
    );
  }
  const share = {} as Record<Category, number>;
  const count = {} as Record<Category, number>;
  for (const category of categories) {
    share[category] = categoryShare[category] * total;
    count[category] = 0;
  }
  let left = total;
  while (left > 0) {
    const open = categories.filter((category) => count[category] < capacity[category]);
    const weight = open.reduce((sum, category) => sum + share[category], 0);
    if (!open.length || weight <= 0) break;
    let given = 0;
    for (const category of open) {
      const want = Math.floor((share[category] / weight) * left);
      const take = Math.min(want, capacity[category] - count[category], left - given);
      count[category] += take;
      given += take;
    }
    if (given === 0) {
      // Rounding left something over: hand it to the first category with room.
      const next = open.find((category) => count[category] < capacity[category]);
      if (!next) break;
      count[next] += 1;
      given = 1;
    }
    left -= given;
  }
  return count;
}

function draftFrom(
  base: Omit<Draft, "priceEgp" | "stock" | "status" | "sales" | "onOffer" | "pack">,
  rng: Rng,
): Draft {
  const [min, max] = base.line.price;
  const priceEgp = int(rng, min, max);
  const roll = rng();
  const status: Product["status"] =
    roll < 0.875 ? "Published" : roll < 0.94 ? "Pending" : roll < 0.975 ? "Hidden" : "Rejected";
  const stockRoll = rng();
  const stock =
    stockRoll < 0.07 ? 0 : stockRoll < 0.19 ? int(rng, 1, 5) : stockRoll < 0.62 ? int(rng, 6, 45) : int(rng, 46, 320);
  // Sales are skewed the way a real catalogue is, and every product draws its own.
  const salesRoll = rng();
  const sales =
    salesRoll < 0.02 ? int(rng, 1200, 4800)
      : salesRoll < 0.08 ? int(rng, 400, 1200)
        : salesRoll < 0.3 ? int(rng, 90, 400)
          : salesRoll < 0.75 ? int(rng, 6, 90) : 0;
  const onOffer = chance(rng, 0.22);
  // One pack size, and the pack price derived from that same size.
  let pack: Draft["pack"];
  if (base.packSize !== undefined) {
    const egp = Math.round((priceEgp * base.packSize * (base.packDiscount ?? 0.9)) / 5) * 5;
    pack = {
      size: base.packSize,
      egp,
      original: chance(rng, 0.35) ? Math.round((egp * 1.18) / 5) * 5 : undefined,
    };
  }
  return { ...base, priceEgp, stock, status, sales, onOffer, pack };
}

/**
 * How one listing's stock is spread over its sizes. A shelf is rarely even: some sizes carry the
 * stock and some carry none, which is the thing the option grid has to be able to show. The counts
 * add up to the listing's own stock, so the two numbers can never disagree.
 */
function variantCounts(
  draft: Draft,
  stock: number,
  rng: Rng,
): Record<string, number> | undefined {
  const variant = draft.line.variant;
  if (!variant || variant.values.length < 2 || stock <= 0) return undefined;
  const values = shuffle(rng, [...variant.values]);
  const kept = values.slice(0, Math.max(1, Math.ceil(values.length * 0.6)));
  const weights = kept.map(() => 0.4 + rng());
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const counts: Record<string, number> = {};
  let left = stock;
  kept.forEach((value, index) => {
    const share =
      index === kept.length - 1
        ? left
        : Math.min(left, Math.round((stock * weights[index]!) / total));
    counts[`${variant.group}=${value}`] = share;
    left -= share;
  });
  // A size that is not on the shelf says so explicitly rather than by being left out.
  for (const value of values.slice(kept.length)) {
    counts[`${variant.group}=${value}`] = 0;
  }
  return counts;
}

function offersFor(
  draft: Draft,
  productId: string,
  rng: Rng,
  sellers: Supplier[],
  weights: [string, number][],
): Offer[] {
  const lead = weighted(rng, weights);
  const price = pricePoint(draft.priceEgp);
  const offers: Offer[] = [
    {
      id: offerId(productId, lead),
      productId,
      supplier: lead,
      price,
      original: draft.onOffer ? pricePoint(draft.priceEgp * (1.15 + rng() * 0.2)) : undefined,
      stock: draft.stock,
      variantStock: variantCounts(draft, draft.stock, rng),
      sku: `${lead.split("-")[0].slice(0, 2).toUpperCase()}-${productId.slice(1)}-${int(rng, 10, 99)}`,
      packSize: draft.packSize,
      status: draft.status,
      version: 1,
    },
  ];
  const rivals = chance(rng, 0.34) ? (chance(rng, 0.22) ? 2 : 1) : 0;
  const others = shuffle(
    rng,
    sellers.map((seller) => seller.id).filter((id) => id !== lead),
  ).slice(0, rivals);
  for (const supplier of others) {
    const [low, high] = pick(rng, rivalMarkup);
    const rivalPrice = pricePoint((price / 100) * (low + rng() * (high - low)));
    const roll = rng();
    const status: Offer["status"] =
      roll < 0.84 ? "Published" : roll < 0.93 ? "Pending" : roll < 0.97 ? "Hidden" : "Rejected";
    const stockRoll = rng();
    const stock = stockRoll < 0.16 ? 0 : stockRoll < 0.35 ? int(rng, 1, 8) : int(rng, 9, 160);
    offers.push({
      id: offerId(productId, supplier),
      productId,
      supplier,
      price: rivalPrice,
      original: rivalPrice > price && chance(rng, 0.18) ? pricePoint((rivalPrice / 100) * 1.2) : undefined,
      stock,
      variantStock: variantCounts(draft, stock, rng),
      sku: `${supplier.split("-")[0].slice(0, 2).toUpperCase()}-${productId.slice(1)}-${int(rng, 10, 99)}`,
      packSize: draft.packSize,
      status,
      version: 1,
    });
  }
  return offers;
}

function toProduct(
  draft: Draft,
  id: string,
  rng: Rng,
  sellers: Supplier[],
  weights: [string, number][],
  addedAt: string,
): Product {
  const offers = offersFor(draft, id, rng, sellers, weights);
  const lead = offers[0];
  return {
    id,
    version: 1,
    addedAt,
    name: draft.name,
    ar: draft.ar,
    brand: draft.brand,
    category: draft.category,
    optionGroups: draft.line.variant
      ? [
          {
            name: draft.line.variant.group,
            values: [...draft.line.variant.values],
            initial: draft.line.variant.initial,
          },
        ]
      : undefined,
    /*
     * A blueprint line owns one picture, and a list is one category, so the line's own picture
     * repeats all the way down it: four recommendations in a row came out identical. Spreading
     * it by the product's own id keeps neighbours distinct and still draws a bundled sample.
     */
    image: (draft.line.image + Number(id.replace(/\D/g, ""))) % 12,
    price: lead.price,
    original: lead.original,
    pack: draft.pack
      ? {
          size: draft.pack.size,
          price: draft.pack.egp * 100,
          original: draft.pack.original ? draft.pack.original * 100 : undefined,
        }
      : undefined,
    stock: lead.stock,
    specs: specsFor(draft.line, draft.brand, draft.variant),
    offers,
    owner: lead.supplier === "kelancare-supply" ? "admin" : "supplier",
    status: lead.status,
    sales: draft.sales,
  };
}

/** Egyptian clinics the demo has delivered to, with the zones the app already ships. */
const clinics = [
  ["Nile Smile Dental Clinic", "Cairo", "Maadi", "12 El Nasr Street"],
  ["El Shorouk Dental Center", "Cairo", "Nasr City", "5 Abbas El Akkad Street"],
  ["Heliopolis Dental Studio", "Cairo", "Heliopolis", "31 Baghdad Street"],
  ["Zamalek Dental Care", "Cairo", "Zamalek", "8 Brazil Street"],
  ["New Cairo Smile Hub", "Cairo", "New Cairo", "90th Street, Building 14"],
  ["Dokki Dental Clinic", "Giza", "Dokki", "17 Tahrir Street"],
  ["Mohandessin Dental Point", "Giza", "Mohandessin", "22 Gameat El Dowal"],
  ["Sheikh Zayed Dental", "Giza", "Sheikh Zayed", "Beverly Hills, Gate 3"],
  ["October Dental Center", "Giza", "6th of October", "Central Axis, Mall 5"],
  ["Smouha Dental Clinic", "Alexandria", "Smouha", "14 Victor Emanuel Street"],
  ["Sidi Gaber Dental", "Alexandria", "Sidi Gaber", "3 El Geish Road"],
  ["Montaza Dental Care", "Alexandria", "Montaza", "9 El Saraya Street"],
] as const;

/**
 * The clinic's own number: stable per clinic, so a year of orders from one clinic is one
 * customer with a history rather than two hundred strangers with one order each.
 */
const clinicPhone = (index: number) =>
  `+2010${String(10_000_000 + index * 137_717).slice(0, 8)}`;

const doctors = [
  "Dr. Nour Hassan",
  "Dr. Karim El Sayed",
  "Dr. Salma Fathy",
  "Dr. Ahmed Magdy",
  "Dr. Yasmine Adel",
  "Dr. Omar Tarek",
  "Dr. Heba Mostafa",
  "Dr. Sherif Amin",
  "Dr. Dina Hany",
  "Dr. Mostafa Kamal",
] as const;

const returnReasons = [
  "Pack arrived opened",
  "Wrong shade delivered",
  "Short expiry date",
  "Item damaged in transit",
  "Ordered the wrong size",
] as const;

/**
 * What a buyer wrote about a delivered line, in the language they wrote it in. Review text is the
 * buyer's own words, not interface copy, so it is stored once and never translated.
 */
const reviewNotes = [
  "وصل قبل الميعاد والتغليف سليم.",
  "المنتج أصلي والسعر أحسن من السوق.",
  "الجودة ممتازة، هطلب تاني.",
  "المقاس مضبوط وزي الصورة.",
  "العلبة وصلت مفتوحة شوية.",
  "تاريخ الانتهاء قريب، خدوا بالكم.",
  "خدمة المورّد سريعة ومحترمة.",
  "الكمية أقل من اللي كنت متوقعها.",
  "Arrived sealed and quickly.",
  "Good quality for the price.",
  "Second time ordering, still reliable.",
] as const;

function iso(day: string, hour: number): string {
  return new Date(`${day}T${String(hour).padStart(2, "0")}:15:00.000Z`).toISOString();
}

function daysBefore(today: string, days: number): string {
  const date = new Date(`${today}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function buildOrders(
  rng: Rng,
  products: Product[],
  today: string,
  sellers: Supplier[],
): { orders: Order[]; reviews: Review[] } {
  const live = products.filter((product) => product.status === "Published" && product.stock > 0);
  const orders: Order[] = [];
  const reviews: Review[] = [];
  const reviewed = new Set<string>();
  for (let index = 0; index < 240; index += 1) {
    // A year of trading, denser in the last weeks, the way a growing clinic account looks.
    const age = Math.round(Math.pow(rng(), 0.9) * 360);
    const day = daysBefore(today, age);
    const lines = int(rng, 1, 5);
    const groups = new Map<SupplierId, ShipmentItem[]>();
    for (let line = 0; line < lines; line += 1) {
      const product = pick(rng, live);
      const offers = (product.offers ?? []).filter((offer) => offer.status === "Published" && offer.stock > 0);
      if (!offers.length) continue;
      const offer = chance(rng, 0.72) ? offers[0] : pick(rng, offers);
      const quantity = int(rng, 1, 3);
      const item: ShipmentItem = {
        offerId: offer.id,
        productId: product.id,
        supplier: offer.supplier,
        sku: offer.sku,
        name: product.name,
        ar: product.ar,
        image: product.image,
        price: offer.price,
        quantity,
        options: undefined,
        packSize: offer.packSize,
      };
      groups.set(offer.supplier, [...(groups.get(offer.supplier) ?? []), item]);
    }
    if (!groups.size) continue;
    const orderId = String(1400 - index);
    const stage = age < 3 ? "Processing" : age < 9 ? "Shipped" : "Delivered";
    const shipments: Shipment[] = [...groups.entries()].map(([supplier, items]) => {
      const zone = sampleZones()[0];
      const fee = deliveryFee(sellers.find((row) => row.id === supplier), zone.fee);
      const shippedAt = stage === "Processing" ? undefined : iso(daysBefore(today, Math.max(0, age - 1)), 11);
      const deliveredAt = stage === "Delivered" ? iso(daysBefore(today, Math.max(0, age - 3)), 15) : undefined;
      const returns =
        stage === "Delivered" && chance(rng, 0.12) && items[0]
          ? [
              {
                sku: items[0].sku,
                quantity: 1,
                reason: pick(rng, returnReasons),
                status: age < 12 ? ("Requested" as const) : age < 20 ? ("Accepted" as const) : ("Received" as const),
                at: iso(daysBefore(today, Math.max(0, age - 5)), 10),
              },
            ]
          : [];
      // A delivered line is the only thing a review can be about, so the demo's reviews are
      // written here, on the lines this marketplace actually delivered. The order has to be old
      // enough for the buyer to have had a day or two with it, and one line is reviewed once.
      if (stage === "Delivered" && deliveredAt && age - 3 >= 2) {
        for (const item of items) {
          const key = orderId + "|" + item.offerId;
          if (reviewed.has(key) || !chance(rng, 0.42)) continue;
          reviewed.add(key);
          const roll = rng();
          const rating =
            roll < 0.55 ? 5 : roll < 0.82 ? 4 : roll < 0.93 ? 3 : roll < 0.98 ? 2 : 1;
          reviews.push({
            orderId,
            offerId: item.offerId,
            productId: item.productId,
            rating,
            text: chance(rng, 0.45) ? pick(rng, reviewNotes) : undefined,
            at: new Date(
              Date.parse(deliveredAt) + int(rng, 1, 2) * 24 * 60 * 60 * 1000,
            ).toISOString(),
          });
        }
      }
      return {
        supplier,
        stage: stage as Shipment["stage"],
        deliveryFee: fee.fee,
        feeSource: fee.source,
        shippedAt,
        deliveredAt,
        receivedAt: stage === "Delivered" ? deliveredAt : undefined,
        items,
        returns,
      };
    });
    const clinicIndex = int(rng, 0, clinics.length - 1);
    const clinic = clinics[clinicIndex];
    // The delivery details describe the clinic, so its phone and its contact do not change from
    // one order to the next; only the dentist on duty would, and the store keeps one contact.
    const contact = doctors[clinicIndex % doctors.length];
    const items = shipments.flatMap((shipment) =>
      shipment.items.map((item) => ({
        id: item.productId,
        offerId: item.offerId,
        name: item.name,
        ar: item.ar,
        image: item.image,
        price: item.price,
        quantity: item.quantity,
        packSize: item.packSize,
        owner: item.supplier === "kelancare-supply" ? ("admin" as const) : ("supplier" as const),
      })),
    );
    orders.push({
      id: orderId,
      date: day,
      shipments,
      stage: aggregateStage(shipments),
      cases: [],
      deliveryFee: shipments.reduce((sum, shipment) => sum + shipment.deliveryFee, 0),
      delivery: {
        // The delivery id, label and address always describe the same clinic.
        id: `clinic-${clinicIndex + 1}`,
        label: clinic[0],
        country: "Egypt",
        recipient: contact,
        phone: clinicPhone(clinicIndex),
        city: clinic[1],
        district: clinic[2],
        address: clinic[3],
        notes: "",
      },
      items,
    });
  }
  return {
    orders: orders.sort((a, b) =>
      a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1,
    ),
    reviews,
  };
}

/**
 * The demo marketplace: a hundred suppliers, every category populated, five thousand distinct
 * master products with one or more supplier offers each, a year of order history split into
 * per-supplier shipments, and a cart that spans suppliers. Pure and deterministic per seed.
 */

/**
 * Kits sold to students: curated sets of real products from one supplier, priced as one unit and
 * tagged with the academic year they are for. A kit is a bundle — several different products sold
 * together — so the cart, checkout and shipment grouping already know what to do with it.
 */
const kitNames: Record<number, [string, string, string[]]> = {
  1: [
    "Year 1 Pre-clinical Kit",
    "حقيبة السنة الأولى — ما قبل الإكلينيكي",
    ["Disposables", "Instruments", "Impression"],
  ],
  2: [
    "Year 2 Restorative Kit",
    "حقيبة السنة الثانية — الترميم",
    ["Restorative", "Instruments", "Disposables"],
  ],
  3: [
    "Year 3 Endodontics Kit",
    "حقيبة السنة الثالثة — علاج الجذور",
    ["Endodontics", "Instruments", "Disposables"],
  ],
  4: [
    "Year 4 Clinical Kit",
    "حقيبة السنة الرابعة — الإكلينيكي",
    ["Handpieces", "Restorative", "Orthodontics"],
  ],
};

export function demoKits(products: Product[], sellers: Supplier[], rng: Rng): Bundle[] {
  const kits: Bundle[] = [];
  for (const [year, [name, ar, wanted]] of Object.entries(kitNames)) {
    // One supplier per kit: the bundle model allows no mixing, and a student collects one order.
    const supplier = sellers[Number(year) - 1] ?? sellers[0];
    const pool = products.filter((product) => {
      if (product.status !== "Published") return false;
      if (!wanted.includes(product.category as string)) return false;
      return (product.offers ?? []).some(
        (offer) => offer.supplier === supplier.id && offer.status === "Published" && offer.stock > 4,
      );
    });
    const chosen = shuffle(rng, pool).slice(0, 5);
    if (chosen.length < 3) continue;
    const components = chosen.map((product) => ({
      offerId: product.offers!.find((offer) => offer.supplier === supplier.id)!.id,
      quantity: int(rng, 1, 2),
    }));
    const full = components.reduce((sum, component) => {
      const offer = products
        .flatMap((product) => product.offers ?? [])
        .find((candidate) => candidate.id === component.offerId);
      return sum + (offer?.price ?? 0) * component.quantity;
    }, 0);
    const price = Math.max(1, Math.round((full * 0.9) / 100) * 100);
    kits.push({
      id: "KIT-" + year,
      version: 1,
      name,
      ar,
      supplier: supplier.id,
      price,
      original: full > price ? full : undefined,
      image: Number(year) % 12,
      status: "Published",
      components,
      year: Number(year),
    });
  }
  return kits;
}

export function demoShop(options: DemoOptions = {}): Shop {
  const total = options.products ?? DEMO_PRODUCTS;
  const today = options.today ?? DEMO_TODAY;
  const rng = createRng(options.seed ?? DEMO_SEED);
  const sellers = demoSellers(options.suppliers ?? DEMO_SELLERS, options.seed ?? DEMO_SEED);
  const weights = leadWeights(sellers);
  const categories = sampleCategories();
  const catalogue = demoCatalogue();
  const capacity = {} as Record<Category, number>;
  for (const category of categories) capacity[category.template as Category] = 0;
  // The blueprint's own rows are keyed by the eight names this generator was written with; a
  // store that holds other categories is a store the API filled, and this generator never runs
  // against it.
  for (const row of catalogue) {
    const key = row.category as Category;
    capacity[key] = (capacity[key] ?? 0) + 1;
  }
  const count = allocate(total, capacity);
  const drafts: Draft[] = [];
  for (const category of categories) {
    const pool = shuffle(rng, catalogue.filter((row) => row.category === category.template));
    for (const base of pool.slice(0, count[category.template as Category] ?? 0)) {
      drafts.push(draftFrom(base, rng));
    }
  }
  // Newest first, mixed across categories: the storefront's "New arrivals" row reads the array
  // in order, and the addedAt stamps agree with it.
  const ordered = drafts
    .map((draft) => ({ draft, rank: rng() }))
    .sort((a, b) => b.rank - a.rank)
    .map((row) => row.draft);
  const newest = Date.UTC(2026, 11, 18, 9, 0, 0);
  const products = ordered.map((draft, index) =>
    toProduct(
      draft,
      `D${101 + index}`,
      rng,
      sellers,
      weights,
      // Newest first: the storefront's "New arrivals" row reads the array in order.
      new Date(newest - index * 3 * 60 * 60 * 1000).toISOString(),
    ),
  );
  const { orders, reviews } = buildOrders(rng, products, today, sellers);
  const bundles = demoKits(products, sellers, rng);
  const cartLines = products
    .filter((product) => product.status === "Published" && product.stock > 2 && (product.offers?.length ?? 0) > 0)
    .slice(4, 7);
  return {
    suppliers: sellers,
    // Nothing is stored about a customer until the admin acts on one; the orders make them.
    customers: [],
    banners: defaultBanners(),
    zones: sampleZones(),
    addresses: [],
    categories,
    proposals: [],
    pages: samplePages(),
    home: defaultHome(),
    accent: "Ocean",
    settings: { submissions: true, review: true, multiSupplierCart: true },
    saved: products.filter((product) => product.status === "Published").slice(0, 6).map((product) => product.id),
    // The shopper already follows one seller, so the followed-sellers row has something in it.
    followedSuppliers: sellers.slice(0, 1).map((seller) => seller.id),
    recentlyViewed: products.filter((product) => product.status === "Published").slice(20, 24).map((product) => product.id),
    // A shopper's own list, so the surface has something real in it on a first visit.
    lists: [
      {
        id: "6f0a2c1e-9f3b-4b1a-8d2e-0c5f7a1b3d90",
        name: "طلبيات العيادة الشهرية",
        createdAt: new Date(newest - 6 * 24 * 60 * 60 * 1000).toISOString(),
        items: products
          .filter((product) => product.status === "Published" && (product.offers?.length ?? 0) > 0)
          .slice(9, 13)
          .map((product, index) => ({
            id: product.id,
            offerId: product.offers?.[0]?.id,
            quantity: index === 0 ? 4 : 1,
          })),
      },
    ],
    cart: cartLines.map((product, index) => ({
      id: product.id,
      // The lead offer, which is always a published one: the cart never points at a pending listing.
      offerId: product.offers?.[0]?.id,
      quantity: index === 0 ? 2 : 1,
    })),
    products,
    reviews,
    bundles,
    orders,
  };
}
