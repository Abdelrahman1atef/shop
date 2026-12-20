export const orderHistoryFilters = ["All", "In progress", "Delivered"] as const;
export type OrderHistoryFilter = (typeof orderHistoryFilters)[number];

export const orderStages = ["All", "Processing", "Shipped", "Delivered"] as const;
export type OrderStageFilter = (typeof orderStages)[number];
