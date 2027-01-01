import { defaultSuppliers, type Supplier, type SupplierId } from "../../domain/suppliers";
import { offerId, type Offer } from "../../domain/offers";
import {
  aggregateStage,
  deliveryFee,
  type Shipment,
  type ShipmentItem,
} from "../../domain/shipments";
import type { Order, Product, Shop } from "../../domain/shop";
import {
  duplicatePreviewProducts,
  masterForPreviewProduct,
  parsePreviewOfferKey,
  previewConfiguration,
  stageForPreviewStage,
  supplierForOwner,
  supplierForPreviewSeller,
} from "./mappings";

/** Preview orders carry no dates, so they share one, and deliveries get a real ship time. */
const PREVIEW_ORDER_DATE = "2026-12-01";
const PREVIEW_SHIPPED_AT = "2026-12-03T10:00:00.000Z";

/** One record the migration could not decide, shown to a reviewer instead of being guessed. */
export type MigrationConflict = {
  kind: "duplicate-mapping" | "price" | "stock" | "configuration" | "unknown-product";
  source: string;
  target: string;
  existing: string;
  imported: string;
  note: string;
};

export type MigrationReport = {
  version: 1;
  products: number;
  offers: number;
  shipments: number;
  importedOrders: number;
  conflicts: MigrationConflict[];
};

export type Migration = { shop: Shop; report: MigrationReport };

type PreviewOffer = { price: number; stock: number; sku: string };
type PreviewShape = {
  cart?: unknown[];
  orders?: {
    id: string;
    deliveries: {
      seller: number;
      fee: number;
      stage: keyof typeof stageForPreviewStage;
      lines: { choice: { product: number; value: number; format: number; pack: boolean }; price: number; quantity: number }[];
    }[];
  }[];
  offers?: Record<string, PreviewOffer>;
};

const sku = (productId: string, supplier: SupplierId) =>
  `${productId}-${supplier.split("-")[0].toUpperCase()}`;

function feeFor(supplier: Supplier | undefined, shop: Shop): { fee: number; source: "supplier" | "zone" } {
  const zone = shop.zones[0]?.fee ?? 0;
  return deliveryFee(supplier, zone);
}

/** The offer a product's legacy fields describe. */
function primaryOffer(product: Product): Offer {
  const supplier = supplierForOwner[product.owner];
  return {
    id: offerId(product.id, supplier),
    productId: product.id,
    supplier,
    price: product.price,
    original: product.original,
    stock: product.stock,
    sku: sku(product.id, supplier),
    options: undefined,
    packSize: product.pack?.size,
    status: product.status,
    version: product.version,
  };
}

function withOffers(product: Product): Product {
  // Always a fresh product with fresh offers: migrate() must not write to its input.
  if (product.offers?.length) return { ...product, offers: [...product.offers] };
  return { ...product, offers: [primaryOffer(product)] };
}

/** Legacy orders become shipments grouped by the supplier that owns each line. */
function withShipments(order: Order, shop: Shop, suppliers: Supplier[]): Order {
  if (order.shipments?.length) return order;
  const groups = new Map<SupplierId, ShipmentItem[]>();
  for (const item of order.items) {
    const supplier = item.owner
      ? supplierForOwner[item.owner]
      : (shop.products.find((product) => product.id === item.id)?.offers?.[0]?.supplier ??
        "kelancare-supply");
    const product = shop.products.find((candidate) => candidate.id === item.id);
    const offer = product?.offers?.find((candidate) => candidate.supplier === supplier);
    groups.set(supplier, [
      ...(groups.get(supplier) ?? []),
      {
        offerId: offer?.id ?? offerId(item.id, supplier),
        productId: item.id,
        supplier,
        sku: offer?.sku ?? sku(item.id, supplier),
        name: item.name,
        ar: item.ar,
        image: item.image,
        price: item.price,
        quantity: item.quantity,
        options: item.options,
        packSize: item.packSize,
      },
    ]);
  }
  const shipments: Shipment[] = [...groups.entries()].map(([supplier, items]) => {
    const { fee, source } = feeFor(
      suppliers.find((candidate) => candidate.id === supplier),
      shop,
    );
    return {
      supplier,
      stage: order.stage,
      deliveryFee: fee,
      feeSource: source,
      shippedAt: order.shippedAt,
      deliveredAt: order.deliveredAt,
      receivedAt: order.receivedAt,
      items,
      returns: [],
    };
  });
  return {
    ...order,
    shipments,
    stage: aggregateStage(shipments),
    deliveryFee: shipments.reduce((sum, shipment) => sum + shipment.deliveryFee, 0),
  };
}

/**
 * Merge the demo store and the marketplace preview into one marketplace snapshot.
 *
 * Pure and repeatable: running it twice on its own output returns the same snapshot, because
 * every record it creates is keyed by a deterministic id and an existing one is never replaced.
 * The caller keeps the previous snapshot, which is what makes the migration reversible.
 *
 * The only value it cannot derive from its input is the moment of the import, which dates a
 * delivered shipment so its return window opens there. That clock is a parameter, so the same
 * input and the same clock still give the same snapshot.
 */
export function migrate(
  shop: Shop,
  preview?: PreviewShape | null,
  now: () => string = () => new Date().toISOString(),
): Migration {
  /*
   * An absent book is a store that predates the field and gets the shop's own sellers. An empty
   * book is a store that says it has none - the storefront reading the API's catalogue knows the
   * sellers that catalogue names and no others - and filling that with the demo's four is how a
   * demo seller reappears in a real store, resolving an id it happens to share and printing a
   * name it does not own.
   */
  const suppliers = shop.suppliers ?? defaultSuppliers();
  const conflicts: MigrationConflict[] = [];
  const products = shop.products.map(withOffers);

  // Preview offers, matched through the explicit tables only. The preview keys an offer by
  // `product-seller-value-format-pack`, so the configuration travels with it.
  const previewOffers = Object.entries(preview?.offers ?? {});
  for (const [key, imported] of previewOffers) {
    const choice = parsePreviewOfferKey(key);
    if (!choice) {
      conflicts.push({
        kind: "unknown-product",
        source: `preview offer ${key}`,
        target: "",
        existing: "",
        imported: key,
        note: "The preview offer key is not product-seller-value-format-pack.",
      });
      continue;
    }
    const target = products.find(
      (product) => product.id === masterForPreviewProduct[choice.product],
    );
    const supplier = supplierForPreviewSeller[choice.seller];
    if (!target || !supplier) {
      conflicts.push({
        kind: "unknown-product",
        source: `preview offer ${key}`,
        target: target?.id ?? "",
        existing: "",
        imported: supplier ?? "",
        note: "No explicit product or supplier mapping for this preview offer.",
      });
      continue;
    }
    if (duplicatePreviewProducts.includes(choice.product)) {
      conflicts.push({
        kind: "duplicate-mapping",
        source: `preview offer ${key}`,
        target: target.id,
        existing: target.name,
        imported: `preview catalog ${choice.product}`,
        note: "Two preview listings map to one master product.",
      });
      continue;
    }
    const axes = previewConfiguration[choice.product];
    if (
      axes &&
      (axes.values[choice.value] === undefined ||
        axes.formats[choice.format] === undefined)
    ) {
      conflicts.push({
        kind: "configuration",
        source: `preview offer ${key}`,
        target: target.id,
        existing: "",
        imported: `${choice.value}-${choice.format}`,
        note: "The preview key names a configuration this product does not have.",
      });
      continue;
    }
    const options: Record<string, string> = {};
    if (axes) {
      options[axes.option] = axes.values[choice.value];
      options.Format = axes.formats[choice.format];
    }
    const packSize = choice.pack ? axes?.packSize : undefined;
    const id =
      choice.value === 0 && choice.format === 0 && !choice.pack
        ? offerId(target.id, supplier)
        : `${offerId(target.id, supplier)}#${choice.value}-${choice.format}-${choice.pack}`;
    const existing = target.offers?.find((offer) => offer.id === id);
    if (existing) {
      // Already imported; a changed preview value is a conflict, never an overwrite.
      if (existing.price !== imported.price) {
        conflicts.push({
          kind: "price",
          source: `preview offer ${key}`,
          target: id,
          existing: String(existing.price),
          imported: String(imported.price),
          note: "Preview price differs from the price already recorded for this supplier.",
        });
      }
      if (existing.stock !== imported.stock) {
        conflicts.push({
          kind: "stock",
          source: `preview offer ${key}`,
          target: id,
          existing: String(existing.stock),
          imported: String(imported.stock),
          note: "Preview stock differs from the stock already recorded for this supplier.",
        });
      }
      continue;
    }
    const clash = (target.offers ?? []).find(
      (offer) =>
        offer.id !== id &&
        offer.supplier === supplier &&
        JSON.stringify(offer.options ?? {}) === JSON.stringify(options) &&
        offer.packSize === packSize,
    );
    if (clash) {
      conflicts.push({
        kind: "configuration",
        source: `preview offer ${key}`,
        target: clash.id,
        existing: clash.sku,
        imported: imported.sku,
        note: "This supplier already sells this configuration under another SKU.",
      });
      continue;
    }
    target.offers = [
      ...(target.offers ?? []),
      {
        id,
        productId: target.id,
        supplier,
        price: imported.price,
        stock: imported.stock,
        sku: imported.sku || sku(target.id, supplier),
        options: Object.keys(options).length ? options : undefined,
        packSize,
        status: "Published",
        version: 1,
      },
    ];
  }

  const orders = shop.orders.map((order) => withShipments(order, { ...shop, products }, suppliers));

  // Preview orders, imported once, keyed by their own id. Anything the maps cannot place is
  // flagged and left out rather than pointed at a default supplier or product.
  const cancelled: string[] = [];
  // One timestamp for the import, so every shipment it brings in shares the same delivery time.
  const importedAt = now();
  for (const order of preview?.orders ?? []) {
    if (orders.some((existing) => existing.id === order.id)) continue;
    if (order.deliveries.some((delivery) => delivery.stage === "Cancelled")) {
      cancelled.push(order.id);
      conflicts.push({
        kind: "unknown-product",
        source: `preview order ${order.id}`,
        target: "",
        existing: "",
        imported: "Cancelled",
        note: "Cancelled preview orders are not imported; they would read as active orders.",
      });
      continue;
    }
    const shipments: Shipment[] = [];
    let unmapped = false;
    for (const delivery of order.deliveries) {
      const supplier = supplierForPreviewSeller[delivery.seller];
      if (!supplier) {
        unmapped = true;
        break;
      }
      const items: ShipmentItem[] = [];
      for (const line of delivery.lines) {
        const productId = masterForPreviewProduct[line.choice.product];
        if (!productId) {
          unmapped = true;
          break;
        }
        const product = products.find((candidate) => candidate.id === productId);
        const offer = product?.offers?.find(
          (candidate) =>
            candidate.supplier === supplier &&
            candidate.options?.Format ===
              previewConfiguration[line.choice.product]?.formats[line.choice.format],
        ) ?? product?.offers?.find((candidate) => candidate.supplier === supplier);
        items.push({
          offerId: offer?.id ?? offerId(productId, supplier),
          productId,
          supplier,
          sku: offer?.sku ?? sku(productId, supplier),
          name: product?.name ?? productId,
          image: product?.image ?? 0,
          price: line.price,
          quantity: line.quantity,
          options: offer?.options,
          packSize: offer?.packSize,
        });
      }
      if (unmapped) break;
      const stage = stageForPreviewStage[delivery.stage];
      shipments.push({
        supplier,
        stage,
        // The preview charged its own per-seller fee. The amount is frozen as it was charged and
        // the source says so: an imported fee is neither today's supplier fee nor today's zone
        // fee, and claiming either would misstate where the money came from.
        deliveryFee: delivery.fee,
        feeSource: "imported" as const,
        // Imported orders share one date, so a delivered shipment opens its return window when
        // the order is imported. A fixed calendar date would already be past and the customer
        // could never return anything on an imported delivered order.
        deliveredAt: stage === "Delivered" ? importedAt : undefined,
        shippedAt: stage === "Delivered" ? PREVIEW_SHIPPED_AT : undefined,
        items,
        returns: [],
      });
    }
    if (unmapped || !shipments.length) {
      conflicts.push({
        kind: "unknown-product",
        source: `preview order ${order.id}`,
        target: "",
        existing: "",
        imported: "",
        note: "A seller or product in this preview order has no explicit mapping.",
      });
      continue;
    }
    orders.push({
      id: order.id,
      date: PREVIEW_ORDER_DATE,
      shipments,
      stage: aggregateStage(shipments),
      cases: [],
      deliveryFee: shipments.reduce((sum, shipment) => sum + shipment.deliveryFee, 0),
      items: shipments.flatMap((shipment) =>
        shipment.items.map((item) => ({
          id: item.productId,
          offerId: item.offerId,
          name: item.name,
          ar: item.ar,
          image: item.image,
          price: item.price,
          quantity: item.quantity,
          options: item.options,
          packSize: item.packSize,
          owner: "supplier" as const,
        })),
      ),
    });
  }

  const migrated: Shop = { ...shop, suppliers, products, orders };
  const imported = orders.filter((order) => order.id.startsWith("K-"));
  return {
    shop: migrated,
    report: {
      version: 1,
      products: products.length,
      offers: products.reduce((sum, product) => sum + (product.offers?.length ?? 0), 0),
      shipments: orders.reduce((sum, order) => sum + (order.shipments?.length ?? 0), 0),
      importedOrders: imported.length,
      conflicts,
    },
  };
}
