import type { Zone } from "@shop/shared/domain/delivery";

export type DeliveryQuote = {
  fee?: number;
  rate?: Zone;
};
