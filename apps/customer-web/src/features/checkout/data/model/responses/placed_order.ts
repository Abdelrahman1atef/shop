import type { Order as ApiOrder } from "@shop/contract/orders";

/** The order the API answers with when one is placed, as the contract defines it. */
export type PlacedOrder = ApiOrder;
