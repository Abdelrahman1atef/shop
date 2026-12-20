import type { Role, Shop } from "../../../../../shared/domain/shop";

export type AccountingScope = {
  role: Role;
  start?: string;
  end?: string;
  stage?: "All" | "Processing" | "Shipped" | "Delivered";
};

export type AccountingReport = ReturnType<
  typeof import("../../../../../shared/domain/sales").salesReport
>;

export type AccountingSource = Pick<Shop, "orders" | "products">;
