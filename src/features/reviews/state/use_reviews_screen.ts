import { useEffect, useMemo } from "react";
import { useShop } from "../../../shared/state/use_shop";
import { useReviewsRepository } from "../di/reviews_di";
import type { ReviewsState } from "./reviews_states";
import { useReviewsStore } from "./reviews_store";

export function useReviewsScreen(): ReviewsState {
  const repository = useReviewsRepository();
  const { shop } = useShop();
  const setScreen = useReviewsStore((state) => state.setScreen);
  const screen = useMemo<ReviewsState>(() => {
    const answer = repository.list();
    if (answer instanceof Promise) return { status: "loading" };
    return answer.isOk()
      ? { status: "success", proposals: answer.value.proposals }
      : { status: "error", failure: answer.error };
  }, [repository, shop]);
  useEffect(() => {
    setScreen(screen);
  }, [screen, setScreen]);
  return screen;
}
