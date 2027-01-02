import type { Order as ApiOrder } from "@shop/contract/orders";
import type { Order, SupportCase } from "../../../../../domain/shop";
import type { Stage } from "../../../../../domain/stages";

/**
 * An order the API serves, in the shape the order screens already draw.
 *
 * The screens were built on the store's own order record, and this is the one place the API's
 * order becomes it, so no screen learns a second vocabulary. Two facts do not travel: the API's
 * offer rows carry no SKU, so the listing's own id stands where a SKU would be - the same
 * fallback the product page uses for a product id - and the API's images are storage keys the
 * storefront cannot load, so an item takes the placeholder slot the screens already draw.
 */
const stageOf = (stage: ApiOrder["stage"]): Stage =>
  stage === "SHIPPED" ? "Shipped" : stage === "DELIVERED" ? "Delivered" : "Processing";

const caseOf = (row: ApiOrder["cases"][number]): SupportCase => ({
  kind:
    row.kind === "CANCEL" ? "cancel" : row.kind === "RETURN" ? "return" : "complaint",
  ref: row.ref,
  at: row.at,
  ...(row.note ? { note: row.note } : {}),
});

export function orderFromApi(row: ApiOrder): Order {
  const shipments = row.shipments.map((shipment) => ({
    supplier: shipment.supplier.id,
    supplierName: shipment.supplier.name,
    supplierAr: shipment.supplier.ar,
    supplierSummary: shipment.supplier,
    stage: stageOf(shipment.stage),
    deliveryFee: shipment.deliveryFee,
    // The order was priced by the shop that charged it, so the fee is neither the supplier's
    // current one nor the zone's: it is the one this order carries.
    feeSource: "imported" as const,
    ...(shipment.shippedAt ? { shippedAt: shipment.shippedAt } : {}),
    ...(shipment.deliveredAt ? { deliveredAt: shipment.deliveredAt } : {}),
    ...(shipment.receivedAt ? { receivedAt: shipment.receivedAt } : {}),
    items: shipment.lines.map((line) => ({
      offerId: line.offerId,
      productId: line.productId,
      supplier: shipment.supplier.id,
      sku: line.offerId,
      name: line.name,
      ar: line.ar,
      image: 0,
      // The API's images are storage keys the storefront cannot load: an empty frame, not a
      // sample photo of some other product.
      photoMissing: true,
      price: line.unitPrice,
      quantity: line.quantity,
      ...(line.options && Object.keys(line.options).length ? { options: line.options } : {}),
      ...(line.packLabel ? { packSize: Number(line.packLabel.replace(/\D+/g, "")) || undefined } : {}),
    })),
    returns: [],
  }));

  return {
    id: row.id,
    number: row.number,
    date: row.createdAt,
    stage: stageOf(row.stage),
    shipments,
    ...(row.cancelledAt ? { cancelledAt: row.cancelledAt } : {}),
    cases: row.cases.map(caseOf),
    placedBy: {
      id: row.placedBy.id,
      name: row.placedBy.name,
      ...(row.placedBy.phone ? { phone: row.placedBy.phone } : {}),
    },
    deliveryFee: row.deliveryFee,
    districtFee: row.districtFee,
    grandTotal: row.grandTotal,
    delivery: {
      recipient: row.address.recipient,
      phone: row.address.phone,
      country: row.address.country,
      city: row.address.city,
      district: row.address.district,
      address: row.address.address,
      notes: row.address.notes ?? "",
    },
    items: shipments.flatMap((shipment) =>
      shipment.items.map((item) => ({
        id: item.productId,
        offerId: item.offerId,
        quantity: item.quantity,
        ...(item.options ? { options: item.options } : {}),
        owner: "supplier" as const,
        name: item.name,
        ar: item.ar,
        image: item.image,
        // The order-level list is the flat view of the same lines, and it is the one the order
        // screens draw: it has to say "no photo" the way the shipment line does, or the sample
        // sheet's slot zero is drawn for a product that has no image the storefront can load.
        photoMissing: item.photoMissing,
        price: item.price,
      })),
    ),
  } as Order;
}
