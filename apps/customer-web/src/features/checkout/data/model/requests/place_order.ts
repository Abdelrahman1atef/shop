import { deliverySchema } from "@shop/shared/domain/shop";

export const placeOrderRequest = deliverySchema.extend({ remember: true as never });
