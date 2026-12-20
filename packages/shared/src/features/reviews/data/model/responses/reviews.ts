import type { Shop } from "../../../../../domain/shop";

export type StoreProposal = Shop["proposals"][number];

export type ReviewsList = {
  proposals: StoreProposal[];
};
