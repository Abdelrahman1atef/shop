import type { Shop } from "../../../../../shared/domain/shop";

export type StoreSettings = Shop["settings"] & { accent: Shop["accent"] };
