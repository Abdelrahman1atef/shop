import {
  cartCount,
  defaults,
  lineKey,
  validOptions,
  type Selection,
} from "./options";
import { available, total, type Product, type Shop } from "./shop";
import { bundleAvailable, bundleStock, type BundleIndex } from "./bundles";
import type { PhotoSet } from "@shop/core/validation/image";

/** The offers and bundles a cart line can be resolved against. */
export function bundleIndex(shop: Shop): BundleIndex {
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

export type CartLine = {
  id: string;
  /** The offer this line buys; a bundle line carries its bundle id instead. */
  offerId?: string;
  bundleId?: string;
  name: string;
  ar?: string;
  image: Product["image"];
  photos?: PhotoSet;
  status: Product["status"];
  price: number;
  original?: number;
  quantity: number;
  packSize?: number;
  options: Selection;
  key: string;
  limit: number;
  valid: boolean;
  available: boolean;
};

/** Resolves stored cart lines against the live catalog, as checkout expects. */
export function resolveCartLines(shop: Shop): CartLine[] {
  return shop.cart.map(({ id, quantity, options, packSize, bundleId, offerId: lineOffer }) => {
    if (bundleId) {
      // A bundle line is priced as the bundle and limited by what its components can supply.
      const kit = (shop.bundles ?? []).find((bundle) => bundle.id === bundleId);
      const room = kit ? bundleStock(kit, bundleIndex(shop)) : 0;
      const inCart = shop.cart
        .filter((line) => line.bundleId === bundleId)
        .reduce((sum, line) => sum + line.quantity, 0);
      return {
        id,
        bundleId,
        name: kit?.name ?? bundleId,
        ar: kit?.ar,
        image: kit?.image ?? 0,
        photos: kit?.photos,
        status: kit?.status ?? "Hidden",
        price: kit?.price ?? 0,
        original: kit?.original,
        quantity,
        packSize: undefined,
        options: {},
        key: lineKey(id, {}, undefined, bundleId),
        limit: room - inCart + quantity,
        valid: !!kit,
        available: !!kit && bundleAvailable(kit, bundleIndex(shop)),
      };
    }
    const product = shop.products.find((p) => p.id === id);
    if (!product) {
      // A line whose product is gone is shown as unavailable rather than crashing the cart.
      return {
        id,
        name: id,
        image: 0,
        status: "Hidden" as const,
        price: 0,
        quantity,
        packSize,
        options: options ?? {},
        key: lineKey(id, options, packSize),
        limit: 0,
        valid: false,
        available: false,
      };
    }
    const selection = options ?? defaults(product);
    /*
     * The offer the line names, when it names one. A line is priced at the price of the listing
     * it bought: a product whose cheapest offer is one seller's does not lend that price to
     * another seller's offer, and the server prices the offer id it is given. The two disagreed
     * only on products with more than one offer, which is every product the API serves - and the
     * order was then refused with "the total changed" for a cart the buyer had just been shown.
     */
    const named = lineOffer ? (product.offers ?? []).find((o) => o.id === lineOffer) : undefined;
    const stock = named ? named.stock : product.stock;
    const limit =
      Math.floor((stock - cartCount(shop.cart, id)) / (packSize ?? 1)) +
      quantity;
    return {
      id,
      offerId: lineOffer,
      name: product.name,
      ar: product.ar,
      image: product.image,
      photos: product.photos,
      status: product.status,
      price: named
        ? named.price
        : packSize
          ? (product.pack?.price ?? 0)
          : product.price,
      original: named ? named.original : product.original,
      quantity,
      packSize,
      options: selection,
      key: lineKey(id, selection, packSize),
      limit,
      valid:
        validOptions(product, selection) &&
        (!packSize || product.pack?.size === packSize),
      available: available(product),
    };
  });
}

export function billableLines(lines: CartLine[]) {
  return lines.filter(
    (line) => line.available && line.valid && line.quantity <= line.limit,
  );
}

export function cartAmount(lines: CartLine[]) {
  return total(billableLines(lines));
}

/**
 * Whether every line that names an offer names one its own product carries.
 *
 * The server prices the offer id it is given, and the client can only price the offer it can
 * resolve. When those are not the same offer the two totals disagree and the order is refused as
 * "the total changed" - for a cart that looked right on screen. A line that cannot be priced
 * honestly is not sent.
 */
export function cartOffersResolve(shop: Shop): boolean {
  return shop.cart.every((line) => {
    if (!line.offerId) return true;
    const product = shop.products.find((row) => row.id === line.id);
    return !!product?.offers?.some((offer) => offer.id === line.offerId);
  });
}

export function cartInvalid(lines: CartLine[]) {
  return lines.some(
    (line) => !line.available || !line.valid || line.quantity > line.limit,
  );
}

/** Signature used to detect a cart change while checkout is open. */
export function cartSignature(shop: Shop, lines: CartLine[]) {
  return (
    JSON.stringify(shop.zones) +
    JSON.stringify(
      lines.map(({ key, quantity, price }) => [key, quantity, price]),
    )
  );
}
