import { z } from "zod";
import type { Shipment, ShipmentItem } from "./shipments";

/**
 * The part of an order these rules need. It is written out rather than imported from `shop.ts`
 * because `shop.ts` imports the review schema from here: a structural type keeps the two files
 * from depending on each other, which the architecture check refuses.
 */
export type OrderLines = {
  date: string;
  cancelledAt?: string;
  shipments?: Shipment[];
};

/**
 * A review is what a buyer writes about a line they were actually delivered.
 *
 * It is keyed by the order line it belongs to — the order and the offer on it — so the store can
 * answer three questions the same way: may this person review this line (only a delivered one),
 * have they already (one review per line), and what does the product's rating mean (the average
 * of the reviews its lines collected). A review of a product nobody bought is not something this
 * store can show, and a review written before delivery is not a review of anything.
 *
 * There is no author name: the storefront has no signed-in identity, so the review is shown as a
 * verified purchase with its date rather than under an invented name.
 */
const label = z.string().trim().min(1).max(100);
export const reviewSchema = z.object({
  /** The order the line was bought on. */
  orderId: label,
  /** The exact line on that order: one supplier's offer of the product. */
  offerId: label,
  productId: label,
  rating: z.int().min(1).max(5),
  text: z.string().trim().min(3).max(600).optional(),
  at: z.iso.datetime(),
});
export type Review = z.infer<typeof reviewSchema>;

/** One line of one order, as the review rules see it. */
export type DeliveredLine = { shipment: Shipment; item: ShipmentItem };

export const reviewKey = (orderId: string, offerId: string) =>
  JSON.stringify([orderId, offerId]);

/** The line this review would be about, when the order actually delivered it. */
export function deliveredLine(
  order: OrderLines,
  offerId: string,
): DeliveredLine | undefined {
  if (order.cancelledAt) return undefined;
  for (const shipment of order.shipments ?? []) {
    const item = shipment.items.find((candidate) => candidate.offerId === offerId);
    if (item && shipment.stage === "Delivered") return { shipment, item };
  }
  return undefined;
}

/** The review already written on that line, if there is one. */
export function reviewedLine(
  reviews: Review[],
  orderId: string,
  offerId: string,
): Review | undefined {
  const key = reviewKey(orderId, offerId);
  return reviews.find((review) => reviewKey(review.orderId, review.offerId) === key);
}

/** Every review of one product, newest first. */
export function productReviews(reviews: Review[], productId: string): Review[] {
  return reviews
    .filter((review) => review.productId === productId)
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/**
 * A product's rating: the count and the mean, or no average at all when nobody has reviewed it.
 * The mean is left unrounded; the screen formats it, so no screen inherits a rounded truth.
 */
export function productRating(
  reviews: Review[],
  productId: string,
): { count: number; average?: number } {
  const mine = reviews.filter((review) => review.productId === productId);
  if (!mine.length) return { count: 0 };
  const sum = mine.reduce((total, review) => total + review.rating, 0);
  return { count: mine.length, average: sum / mine.length };
}
