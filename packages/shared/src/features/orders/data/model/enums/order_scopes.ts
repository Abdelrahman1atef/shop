export const orderHistoryFilters = ["All", "In progress", "Delivered", "Cancelled"] as const;
export type OrderHistoryFilter = (typeof orderHistoryFilters)[number];

/** The board's stage tabs, plus the one state that is not a stage: a cancelled order. */
export const orderStages = ["All", "Processing", "Shipped", "Delivered", "Cancelled"] as const;
export type OrderStageFilter = (typeof orderStages)[number];
