import type { Role, Shop } from "../../../../../domain/shop";
import type { SupplierId } from "../../../../../domain/suppliers";

export type AccountingScope = {
  role: Role;
  /** The session supplier: the report is that supplier's lines, not one fixed supplier's. */
  supplier?: SupplierId;
  start?: string;
  end?: string;
  stage?: "All" | "Processing" | "Shipped" | "Delivered";
};

export type AccountingReport = ReturnType<
  typeof import("@shop/shared/domain/sales").salesReport
>;

export type AccountingSource = Pick<Shop, "orders" | "products">;
