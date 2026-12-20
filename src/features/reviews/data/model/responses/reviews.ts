import type { Shop } from "../../../../../shared/domain/shop";

export type StoreProposal = Shop["proposals"][number];

export type ReviewsList = {
  proposals: StoreProposal[];
};
