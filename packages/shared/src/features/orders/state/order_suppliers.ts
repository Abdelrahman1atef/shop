import type { Order } from "../../../domain/shop";
import type { Supplier } from "../../../domain/suppliers";

/**
 * The sellers an order names, in the store's supplier shape.
 *
 * An order carries the seller's terms on each shipment, and the order page reads its terms from
 * the store's book. A browser that has never opened a product page holds no book, so without this
 * the page described a seller it had never read: one day of preparation and no return window for
 * a seller that ships in two and allows ten. Folding the order's own record in is the same rule
 * the product read follows.
 */
export function suppliersFromOrder(order: Order): Supplier[] {
  return (order.shipments ?? [])
    .map((shipment) => shipment.supplierSummary)
    .filter((summary): summary is NonNullable<typeof summary> => !!summary)
    .map((summary) => ({
      id: summary.id,
      name: summary.name,
      ar: summary.ar,
      initials: summary.initials ?? summary.name.slice(0, 2).toUpperCase(),
      ...(summary.fee === null || summary.fee === undefined ? {} : { fee: summary.fee }),
      prepDays: summary.prepDays,
      rating: summary.rating ?? 0,
      area: summary.area ?? "",
      policy: summary.returnPolicy.slice(0, 80),
      returnWindowDays: summary.returnWindowDays,
      returnPolicy: summary.returnPolicy,
      returnPolicyAr: summary.returnPolicyAr,
      status: summary.status === "SUSPENDED" ? "suspended" : "active",
    }) as Supplier);
}
