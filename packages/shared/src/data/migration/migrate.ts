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
  stageForPreviewStage,
  supplierForOwner,
  supplierForPreviewSeller,
} from "./mappings";

/** One record the migration could not decide, shown to a reviewer instead of being guessed. */
export type MigrationConflict = {
  kind: "duplicate-mapping" | "price" | "stock" | "configuration";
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
    deliveryFee:
      shipments.reduce((sum, shipment) => sum + shipment.deliveryFee, 0) ||
      order.deliveryFee,
  };
}

/**
 * Merge the demo store and the marketplace preview into one marketplace snapshot.
 *
 * Pure and repeatable: running it twice on its own output returns the same snapshot, because
 * every record it creates is keyed by a deterministic id and an existing one is never replaced.
 * The caller keeps the previous snapshot, which is what makes the migration reversible.
 */
export function migrate(shop: Shop, preview?: PreviewShape | null): Migration {
  const suppliers = shop.suppliers?.length ? shop.suppliers : defaultSuppliers();
  const conflicts: MigrationConflict[] = [];
  const products = shop.products.map(withOffers);

  // Preview products, matched through the explicit table only.
  for (const [key, mapping] of Object.entries(masterForPreviewProduct)) {
    const index = Number(key);
    const target = products.find((product) => product.id === mapping);
    if (!target) continue;
    if (duplicatePreviewProducts.includes(index)) {
      conflicts.push({
        kind: "duplicate-mapping",
        source: `preview catalog ${index}`,
        target: mapping,
        existing: target.name,
        imported: `preview catalog ${index}`,
        note: "Two preview listings map to one master product.",
      });
      continue;
    }
    for (const [sellerIndex, supplier] of supplierForPreviewSeller.entries()) {
      const imported = preview?.offers?.[`${index}-${sellerIndex}`];
      if (!imported) continue;
      const id = offerId(target.id, supplier);
      if (target.offers?.some((offer) => offer.id === id)) continue;
      const price = Math.round(imported.price / 1) ;
      const existing = target.offers?.[0];
      if (existing && existing.price !== price) {
        conflicts.push({
          kind: "price",
          source: `preview offer ${index}-${sellerIndex}`,
          target: id,
          existing: String(existing.price),
          imported: String(price),
          note: "Preview price differs from the store's price.",
        });
      }
      target.offers = [
        ...(target.offers ?? []),
        {
          id,
          productId: target.id,
          supplier,
          price,
          stock: imported.stock,
          sku: imported.sku || sku(target.id, supplier),
          options: undefined,
          packSize: undefined,
          status: "Pending",
          version: 1,
        },
      ];
    }
  }

  const orders = shop.orders.map((order) => withShipments(order, { ...shop, products }, suppliers));

  // Preview orders, imported once, keyed by their own id.
  let importedOrders = 0;
  for (const order of preview?.orders ?? []) {
    if (orders.some((existing) => existing.id === order.id)) continue;
    const shipments: Shipment[] = order.deliveries.map((delivery) => {
      const supplier = supplierForPreviewSeller[delivery.seller] ?? "nile-supply";
      const items: ShipmentItem[] = delivery.lines.map((line) => {
        const productId = masterForPreviewProduct[line.choice.product] ?? "D101";
        return {
          offerId: offerId(productId, supplier),
          productId,
          supplier,
          sku: sku(productId, supplier),
          name: products.find((product) => product.id === productId)?.name ?? productId,
          image: products.find((product) => product.id === productId)?.image ?? 0,
          price: line.price,
          quantity: line.quantity,
          options: undefined,
          packSize: undefined,
        };
      });
      return {
        supplier,
        stage: stageForPreviewStage[delivery.stage],
        deliveryFee: delivery.fee,
        feeSource: "supplier" as const,
        items,
        returns: [],
      };
    });
    if (!shipments.length) continue;
    importedOrders += 1;
    orders.push({
      id: order.id,
      date: "2026-12-01",
      shipments,
      stage: aggregateStage(shipments),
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
  return {
    shop: migrated,
    report: {
      version: 1,
      products: products.length,
      offers: products.reduce((sum, product) => sum + (product.offers?.length ?? 0), 0),
      shipments: orders.reduce((sum, order) => sum + (order.shipments?.length ?? 0), 0),
      importedOrders,
      conflicts,
    },
  };
}
