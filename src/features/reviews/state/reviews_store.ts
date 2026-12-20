import { create } from "zustand";
import type { ReviewsState } from "./reviews_states";

type ReviewsStore = {
  screen: ReviewsState;
  setScreen: (screen: ReviewsState) => void;
};

export const useReviewsStore = create<ReviewsStore>()((set) => ({
  screen: { status: "loading" },
  setScreen: (screen) => set({ screen }),
}));
