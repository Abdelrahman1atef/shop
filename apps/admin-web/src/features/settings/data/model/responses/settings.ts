import type { Shop } from "@shop/shared/domain/shop";

export type StoreSettings = Shop["settings"] & { accent: Shop["accent"] };
