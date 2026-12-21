import type { PhotoSet } from "@shop/core/validation/image";
import { lineKey, validOptions } from "./options";
import {
  available,
  purchasingListSchema,
  type ListItem,
  type Product,
  type PurchasingList,
  type Shop,
} from "./shop";

// The schema lives beside the other shop records so the store has one shape; these are the
// helpers that read a list.
export { purchasingListSchema, type ListItem, type PurchasingList };

/**
 * A personal purchasing list: a named set of things a person means to buy, with quantities, that
 * they can push into the cart when the order is actually placed. It belongs to the person using
 * this browser and to nobody else — there are no clinic accounts, no shared lists and no approval
 * step, which is the owner's decision for this marketplace.
 */
/** One entry per exact configuration, the same key a cart line uses. */
export const listKey = (item: Pick<ListItem, "id" | "options" | "packSize" | "offerId">) =>
  lineKey(item.id, item.options, item.packSize, item.offerId);

export function listById(
  lists: PurchasingList[],
  id: string,
): PurchasingList | undefined {
  return lists.find((list) => list.id === id);
}

export function listUnits(list: PurchasingList): number {
  return list.items.reduce((sum, item) => sum + item.quantity, 0);
}

/** A list entry resolved against the live catalogue, for showing and for pricing. */
export type ListLine = {
  item: ListItem;
  key: string;
  name: string;
  ar?: string;
  image: Product["image"];
  photos?: PhotoSet;
  price: number;
  supplier?: string;
  supplierName?: string;
  available: boolean;
};

export function listLine(shop: Shop, item: ListItem): ListLine {
  const product = shop.products.find((candidate) => candidate.id === item.id);
  const offer = item.offerId
    ? product?.offers?.find((candidate) => candidate.id === item.offerId)
    : product?.offers?.[0];
  const price = item.packSize
    ? (product?.pack?.size === item.packSize ? product.pack.price : (offer?.price ?? 0))
    : (offer?.price ?? product?.price ?? 0);
  const sellable =
    !!product &&
    available(product) &&
    (offer ? offer.status === "Published" && offer.stock > 0 : true) &&
    (!item.options || validOptions(product, item.options)) &&
    (!item.packSize || product.pack?.size === item.packSize);
  return {
    item,
    key: listKey(item),
    name: product?.name ?? item.id,
    ar: product?.ar,
    image: product?.image ?? 0,
    photos: product?.photos,
    price,
    supplier: offer?.supplier,
    supplierName: shop.suppliers?.find((row) => row.id === offer?.supplier)?.name,
    available: sellable,
  };
}

export function listLines(shop: Shop, list: PurchasingList): ListLine[] {
  return list.items.map((item) => listLine(shop, item));
}

/** What the list would cost if everything on it could be bought today. */
export function listValue(shop: Shop, list: PurchasingList): number {
  return listLines(shop, list)
    .filter((line) => line.available)
    .reduce((sum, line) => sum + line.price * line.item.quantity, 0);
}

/** The list entries that can actually go into a cart. */
export function listCartLines(shop: Shop, list: PurchasingList) {
  return listLines(shop, list)
    .filter((line) => line.available)
    .map((line) => ({
      id: line.item.id,
      offerId: line.item.offerId,
      options: line.item.options,
      packSize: line.item.packSize,
      quantity: line.item.quantity,
    }));
}
