import { defaultBanners, type Category, type Order, type Product, type Shop } from "../../domain/shop";
import { sampleZones } from "../../domain/delivery";
import type { Supplier, SupplierId } from "../../domain/suppliers";
import { offerId, type Offer } from "../../domain/offers";
import { aggregateStage, deliveryFee, type Shipment, type ShipmentItem } from "../../domain/shipments";
import { samplePages } from "../pages";
import { sampleCategories } from "../seed";
import { blueprint, categoryShare, specsFor, type Family } from "./blueprint";
import { demoSellers } from "./suppliers";
import { chance, createRng, int, pick, pricePoint, shuffle, weighted, type Rng } from "./rng";

import { DEMO_PRODUCTS, DEMO_SEED, DEMO_TODAY } from "./seed_value";
export { DEMO_PRODUCTS, DEMO_SEED, DEMO_TODAY };

/** How many suppliers the demo marketplace simulates: the four built-in ones and 96 more. */
export const DEMO_SELLERS = 100;

export type DemoOptions = { products?: number; seed?: number; today?: string; suppliers?: number };

/**
 * Extra SKUs per family that a real dental catalogue also carries: the same product in a value
 * pack, a clinic pack, a case, or the other voltage. They keep names unique and plausible when a
 * family is multiplied out to fill the catalogue.
 */
const presentations: Record<Category, string[]> = {
  Restorative: ["", "• Value pack", "• Clinic pack", "• Trial kit"],
  Instruments: ["", "• Set of 3", "• Set of 6", "• Clinic kit"],
  Endodontics: ["", "• Assorted", "• Clinic pack", "• Refill"],
  Disposables: ["", "• Case of 10", "• Value pack", "• Bulk box"],
  Equipment: ["", "• 220 V", "• 110 V", "• Clinic bundle"],
  Orthodontics: ["", "• Upper", "• Lower", "• Full case"],
  Impression: ["", "• Refill", "• Value pack", "• Clinic pack"],
  Handpieces: ["", "• With LED", "• Borden", "• Midwest"],
};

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

/** How a second or third supplier prices the same master product against the lead offer. */
const rivalMarkup: [number, number][] = [
  [0.93, 0.97],
  [0.98, 1.04],
  [1.05, 1.18],
];

type Draft = {
  category: Category;
  family: Family;
  brand: string;
  name: string;
  ar: string;
  config?: string;
  priceEgp: number;
  stock: number;
  status: Product["status"];
  sales: number;
  onOffer: boolean;
  pack?: { size: number; egp: number; original?: number };
  arrival: number;
};

function variantOf(family: Family, rng: Rng): string | undefined {
  if (!family.variant) return undefined;
  return pick(rng, family.variant.values);
}

function draftSku(family: Family, category: Category, brand: string, presentation: string, rng: Rng): Draft {
  const variant = variantOf(family, rng);
  const config = presentation || undefined;
  const name = [family.en, variant, config].filter(Boolean).join(" ");
  const ar = [family.ar, variant, config].filter(Boolean).join(" ");
  const [min, max] = family.price;
  const priceEgp = int(rng, min, max);
  const roll = rng();
  const status: Product["status"] =
    roll < 0.875 ? "Published" : roll < 0.94 ? "Pending" : roll < 0.975 ? "Hidden" : "Rejected";
  const stockRoll = rng();
  const stock = stockRoll < 0.07 ? 0 : stockRoll < 0.19 ? int(rng, 1, 5) : stockRoll < 0.62 ? int(rng, 6, 45) : int(rng, 46, 320);
  // Sales are skewed: a few products carry most of the volume, the way a real catalogue behaves.
  const salesRoll = rng();
  const sales = salesRoll < 0.06 ? int(rng, 900, 4200) : salesRoll < 0.3 ? int(rng, 120, 900) : salesRoll < 0.75 ? int(rng, 8, 120) : 0;
  const pack =
    family.pack && chance(rng, 0.7)
      ? {
          size: pick(rng, family.pack.sizes),
          egp: Math.round((priceEgp * pick(rng, family.pack.sizes) * family.pack.discount) / 5) * 5,
          original: chance(rng, 0.35) ? Math.round((priceEgp * pick(rng, family.pack.sizes) * family.pack.discount * 1.18) / 5) * 5 : undefined,
        }
      : undefined;
  return {
    category,
    family,
    brand,
    name,
    ar,
    config,
    priceEgp,
    stock,
    status,
    sales,
    onOffer: chance(rng, 0.22),
    pack,
    arrival: rng(),
  };
}

function expandCategory(category: Category, rng: Rng, target: number): Draft[] {
  const families = blueprint[category];
  const pool: Draft[] = [];
  for (const family of families) {
    for (const brand of family.brands) {
      for (const presentation of presentations[category]) {
        const sku = draftSku(family, category, brand, presentation, rng);
        if (pool.some((row) => row.name === sku.name)) continue;
        pool.push(sku);
      }
    }
  }
  const rows: Draft[] = [];
  const shuffled = shuffle(rng, pool);
  for (let i = 0; i < target; i += 1) {
    const base = shuffled[i % shuffled.length];
    if (i < shuffled.length) {
      rows.push(base);
      continue;
    }
    // Past the blueprint's own breadth, keep names distinct with a case size the family can sell.
    const pass = Math.floor(i / shuffled.length);
    const size = [5, 10, 20, 25, 50][pass % 5];
    rows.push({
      ...base,
      name: `${base.name} • Pack of ${size}`,
      ar: `${base.ar} • عبوة ${size}`,
      config: `Pack of ${size}`,
      arrival: rng(),
    });
  }
  return rows;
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
  const leadStock = draft.stock;
  const offers: Offer[] = [
    {
      id: offerId(productId, lead),
      productId,
      supplier: lead,
      price,
      original: draft.onOffer ? pricePoint(draft.priceEgp * (1.15 + rng() * 0.2)) : undefined,
      stock: leadStock,
      sku: `${lead.split("-")[0].slice(0, 2).toUpperCase()}-${productId.slice(1)}-${int(rng, 10, 99)}`,
      packSize: draft.pack?.size,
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
    const status: Offer["status"] = roll < 0.84 ? "Published" : roll < 0.93 ? "Pending" : roll < 0.97 ? "Hidden" : "Rejected";
    const stockRoll = rng();
    offers.push({
      id: offerId(productId, supplier),
      productId,
      supplier,
      price: rivalPrice,
      original: rivalPrice > price && chance(rng, 0.18) ? pricePoint((rivalPrice / 100) * 1.2) : undefined,
      stock: stockRoll < 0.16 ? 0 : stockRoll < 0.35 ? int(rng, 1, 8) : int(rng, 9, 160),
      sku: `${supplier.split("-")[0].slice(0, 2).toUpperCase()}-${productId.slice(1)}-${int(rng, 10, 99)}`,
      packSize: draft.pack?.size,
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
    optionGroups: draft.family.variant
      ? [
          {
            name: draft.family.variant.group,
            values: [...draft.family.variant.values],
            initial: draft.family.variant.initial,
          },
        ]
      : undefined,
    image: draft.family.image,
    price: lead.price,
    original: lead.original,
    pack: draft.pack
      ? { size: draft.pack.size, price: draft.pack.egp * 100, original: draft.pack.original ? draft.pack.original * 100 : undefined }
      : undefined,
    stock: lead.stock,
    specs: specsFor(draft.family, draft.brand),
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
): Order[] {
  const live = products.filter((product) => product.status === "Published" && product.stock > 0);
  const orders: Order[] = [];
  let nextId = 1189;
  for (let index = 0; index < 140; index += 1) {
    const age = Math.round(Math.pow(rng(), 0.85) * 75);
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
    const stage = age < 3 ? "Processing" : age < 9 ? "Shipped" : "Delivered";
    const shipments: Shipment[] = [...groups.entries()].map(([supplier, items]) => {
      const zone = sampleZones()[0];
      const fee = deliveryFee(
        sellers.find((row) => row.id === supplier),
        zone.fee,
      );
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
    const clinic = pick(rng, clinics);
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
      id: String(nextId),
      date: day,
      shipments,
      stage: aggregateStage(shipments),
      deliveryFee: shipments.reduce((sum, shipment) => sum + shipment.deliveryFee, 0),
      delivery: {
        id: `clinic-${index % clinics.length}`,
        label: clinic[0],
        country: "Egypt",
        recipient: pick(rng, doctors),
        phone: `+2010${int(rng, 10000000, 99999999)}`,
        city: clinic[1],
        district: clinic[2],
        address: clinic[3],
        notes: "",
      },
      items,
    });
    nextId -= 1;
  }
  return orders.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1));
}

/**
 * The demo marketplace: four suppliers, every category populated, five thousand master products
 * with one or more supplier offers each, a year of order history split into per-supplier
 * shipments, and a cart that spans suppliers. Pure and deterministic for a given seed.
 */
export function demoShop(options: DemoOptions = {}): Shop {
  const total = options.products ?? DEMO_PRODUCTS;
  const today = options.today ?? DEMO_TODAY;
  const rng = createRng(options.seed ?? DEMO_SEED);
  const sellers = demoSellers(options.suppliers ?? DEMO_SELLERS, options.seed ?? DEMO_SEED);
  const weights = leadWeights(sellers);
  const categories = sampleCategories();
  const drafts: Draft[] = [];
  for (const category of categories) {
    const share = categoryShare[category.template];
    const target = Math.max(1, Math.round(share * total));
    drafts.push(...expandCategory(category.template, rng, target));
  }
  const ordered = drafts.sort((a, b) => b.arrival - a.arrival).slice(0, total);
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
  const orders = buildOrders(rng, products, today, sellers);
  const cartLines = products.filter((product) => product.status === "Published" && product.stock > 2).slice(4, 7);
  return {
    suppliers: sellers,
    banners: defaultBanners(),
    zones: sampleZones(),
    addresses: [],
    categories,
    proposals: [],
    pages: samplePages(),
    accent: "Ocean",
    settings: { submissions: true, review: true, multiSupplierCart: true },
    saved: products.filter((product) => product.status === "Published").slice(0, 6).map((product) => product.id),
    cart: cartLines.map((product, index) => ({
      id: product.id,
      offerId: product.offers?.[index % (product.offers?.length ?? 1)]?.id,
      quantity: index === 0 ? 2 : 1,
    })),
    products,
    orders,
  };
}
