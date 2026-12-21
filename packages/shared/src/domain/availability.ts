import type { Offer } from "./offers";
import type { Product } from "./shop";
import { optionsFor, type Selection } from "./options";

/**
 * What the shelf actually holds for the configuration a buyer is looking at.
 *
 * A listing's stock is one number, and a listing with a size or a shade is several
 * configurations of the same thing: two boxes of medium gloves and none of large is a normal
 * shelf, not a rounding error. An offer may therefore carry its own count per option value
 * (`variantStock`, keyed `Group=Value`), and everything that asks "can I buy this" reads it
 * through here rather than from the listing's total. An offer that carries none — every listing
 * written before the field existed — keeps the old answer: the whole listing's stock is available
 * in every configuration, which is what the store said before it knew better.
 */

/** Below this many units the shelf is worth warning about. */
export const LOW_STOCK_BELOW = 5;

export const variantStockKey = (group: string, value: string) =>
  `${group}=${value}`;

/** The units an offer holds of one option value, or undefined when it does not say. */
export function variantUnits(
  offer: Offer | undefined,
  group: string,
  value: string,
): number | undefined {
  return offer?.variantStock?.[variantStockKey(group, value)];
}

/**
 * The units available for a whole selection, and whether that answer came from the offer's own
 * per-value counts. A configuration is only as available as its scarcest part, so the smallest
 * counted group decides. `perVariant` is false for an offer that carries no counts, where the
 * listing's own stock is the only answer there is.
 */
export function selectionStock(
  offer: Offer | undefined,
  selection: Selection,
): { units: number; perVariant: boolean } {
  const counts = Object.entries(selection)
    .map(([group, value]) => variantUnits(offer, group, value))
    .filter((count): count is number => count !== undefined);
  if (!counts.length) return { units: offer?.stock ?? 0, perVariant: false };
  return { units: Math.min(...counts), perVariant: true };
}

/** The units available for a selection, without saying where the number came from. */
export function selectionUnits(
  offer: Offer | undefined,
  selection: Selection,
): number {
  return selectionStock(offer, selection).units;
}

/**
 * The part of a selection that the offer keeps its own counts for, as a comparable string. Two
 * cart lines with the same signature are the same configuration, so their quantities compete for
 * the same shelf space.
 */
export function variantSignature(
  offer: Offer | undefined,
  selection: Selection,
): string {
  const counted = Object.entries(selection)
    .filter(([group, value]) => variantUnits(offer, group, value) !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(counted);
}

/** Whether the shelf is low but not empty. */
export function lowStock(units: number): boolean {
  return units > 0 && units < LOW_STOCK_BELOW;
}

/** The option values of one group with their own counts, for the option grid. */
export function groupAvailability(
  product: Product,
  offer: Offer | undefined,
  group: string,
): Map<string, number> {
  const values = optionsFor(product).find((entry) => entry.name === group)?.values ?? [];
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, variantUnits(offer, group, value) ?? offer?.stock ?? 0);
  }
  return counts;
}

/**
 * Where a product stands inside its own category, by the units it has sold. It is computed from
 * the catalogue's own `sales`, never from a number written for the badge, and a product that has
 * sold nothing has no rank to print.
 */
export function categoryRank(
  products: Product[],
  product: Product,
): { rank: number; of: number } | undefined {
  if (product.sales <= 0) return undefined;
  const shelf = products
    .filter(
      (candidate) =>
        candidate.status === "Published" && candidate.category === product.category,
    )
    .sort((a, b) =>
      b.sales - a.sales || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
  const index = shelf.findIndex((candidate) => candidate.id === product.id);
  if (index < 0) return undefined;
  return { rank: index + 1, of: shelf.length };
}
