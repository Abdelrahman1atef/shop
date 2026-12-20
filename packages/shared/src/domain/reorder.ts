import { lineKey, validOptions, type Selection } from "./options";
import { bundleAvailable, bundleById, type BundleIndex } from "./bundles";
import type { Order, Product, Shop } from "./shop";

/**
 * Buying something again means buying the same thing again: the same offer, from the same
 * supplier, at the configuration that was bought. A product can now carry several supplier
 * offers, so a line that fell back to "some offer for this product" would quietly hand the
 * person a different seller at a different price. When the offer that was bought is gone, the
 * line says so instead.
 */
export type ReorderState = "available" | "gone" | "sold-out";

export type ReorderLine = {
  /** The exact purchase: product, offer, pack and options. */
  key: string;
  id: string;
  bundleId?: string;
  offerId?: string;
  options?: Selection;
  packSize?: number;
  quantity: number;
  name: string;
  ar?: string;
  image: Product["image"];
  /** What the line costs today, from the offer that was bought. */
  price: number;
  supplier?: string;
  supplierName?: string;
  date: string;
  state: ReorderState;
};

type PurchasedLine = Order["items"][number];

function index(shop: Shop): BundleIndex {
  return {
    bundles: shop.bundles ?? [],
    offers: shop.products.flatMap((product) =>
      (product.offers ?? []).map((offer) => ({
        id: offer.id,
        productId: offer.productId,
        supplier: offer.supplier,
        stock: offer.stock,
        status: offer.status,
      })),
    ),
  };
}

function supplierName(shop: Shop, id?: string) {
  if (!id) return undefined;
  return shop.suppliers?.find((supplier) => supplier.id === id)?.name ?? id;
}

/** One bought line resolved against the live catalogue, and whether it can be bought again. */
export function reorderLine(
  shop: Shop,
  item: PurchasedLine,
  date: string,
): ReorderLine {
  const base = {
    key: lineKey(item.id, item.options, item.packSize, item.offerId ?? item.bundleId),
    id: item.id,
    bundleId: item.bundleId,
    offerId: item.offerId,
    options: item.options,
    packSize: item.packSize,
    quantity: item.quantity,
    name: item.name,
    ar: item.ar,
    image: item.image,
    date,
  };
  if (item.bundleId) {
    const kit = bundleById(shop.bundles ?? [], item.bundleId);
    return {
      ...base,
      price: kit?.price ?? 0,
      supplier: kit?.supplier,
      supplierName: supplierName(shop, kit?.supplier),
      state: !kit ? "gone" : bundleAvailable(kit, index(shop)) ? "available" : "sold-out",
    };
  }
  const product = shop.products.find((candidate) => candidate.id === item.id);
  // An older order may not name the offer it bought. That is only unambiguous while the product
  // has a single seller; with several, the line cannot be rebuilt without guessing.
  const offer = item.offerId
    ? product?.offers?.find((candidate) => candidate.id === item.offerId)
    : product?.offers?.length === 1
      ? product.offers[0]
      : undefined;
  // A withdrawn listing is as gone as a deleted one: neither can be bought from that seller.
  const listed = !!offer && offer.status === "Published";
  const fits =
    !!product &&
    (!item.options || validOptions(product, item.options)) &&
    (!item.packSize || offer?.packSize === item.packSize);
  return {
    ...base,
    // The offer that was actually bought: for an older order that named none, the product's only
    // listing, and never a pick from several.
    offerId: offer?.id,
    price: offer?.price ?? item.price,
    supplier: offer?.supplier,
    supplierName: supplierName(shop, offer?.supplier),
    state: !listed || !fits ? "gone" : (offer?.stock ?? 0) > 0 ? "available" : "sold-out",
  };
}

/**
 * Everything a person has bought, newest first, one entry per exact purchase. A line whose offer
 * has since been withdrawn stays in the list so the person sees why it cannot come back.
 */
export function boughtLines(shop: Shop): ReorderLine[] {
  const seen = new Set<string>();
  const lines: ReorderLine[] = [];
  const orders = [...shop.orders].sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1,
  );
  for (const order of orders) {
    for (const item of order.items) {
      const line = reorderLine(shop, item, order.date);
      if (seen.has(line.key)) continue;
      seen.add(line.key);
      lines.push(line);
    }
  }
  return lines;
}

/** The bought lines that can actually be bought again, newest first. */
export function buyAgainLines(shop: Shop, limit = 0): ReorderLine[] {
  const lines = boughtLines(shop).filter((line) => line.state === "available");
  return limit ? lines.slice(0, limit) : lines;
}

/** What to send to the store to buy one of these lines again. */
export function reorderPayload(line: ReorderLine) {
  return {
    id: line.id,
    bundleId: line.bundleId,
    offerId: line.offerId,
    options: line.options,
    packSize: line.packSize,
    quantity: line.quantity,
  };
}
