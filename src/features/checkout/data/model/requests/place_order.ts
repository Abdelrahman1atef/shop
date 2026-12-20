import { deliverySchema } from "../../../../../shared/domain/shop";

export const placeOrderRequest = deliverySchema.extend({ remember: true as never });
