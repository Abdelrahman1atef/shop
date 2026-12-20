import type { Order } from "../../../../../shared/domain/shop";

export type OrderList = {
  orders: Order[];
  total: number;
};

export type OrderFilter = {
  stage: "All" | Order["stage"];
  search: string;
};
