import {
  cartCount,
  defaults,
  lineKey,
  validOptions,
  type Selection,
} from "./options";
import { available, total, type Product, type Shop } from "./shop";

export type CartLine = {
  id: string;
  name: string;
  ar?: string;
  image: Product["image"];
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
  return shop.cart.map(({ id, quantity, options, packSize }) => {
    const product = shop.products.find((p) => p.id === id)!;
    const selection = options ?? defaults(product);
    const limit =
      Math.floor((product.stock - cartCount(shop.cart, id)) / (packSize ?? 1)) +
      quantity;
    return {
      id,
      name: product.name,
      ar: product.ar,
      image: product.image,
      status: product.status,
      price: packSize ? (product.pack?.price ?? 0) : product.price,
      original: product.original,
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
