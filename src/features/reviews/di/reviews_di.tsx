import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../shared/di/shared_di";
import { ReviewsLocalDataSource } from "../data/data_source/local/reviews_local_data_source";
import { ReviewsRepositoryImpl } from "../data/repo/reviews_repository_impl";
import type { ReviewsRepository } from "../data/repo/reviews_repository";

const ReviewsContext = createContext<ReviewsRepository | null>(null);

export function ReviewsProvider({ children }: { children: ReactNode }) {
  const shop = useShopRepository();
  const repository = useMemo(
    () => new ReviewsRepositoryImpl(new ReviewsLocalDataSource(shop)),
    [shop],
  );
  return (
    <ReviewsContext.Provider value={repository}>{children}</ReviewsContext.Provider>
  );
}

export function useReviewsRepository(): ReviewsRepository {
  const repository = useContext(ReviewsContext);
  if (!repository) throw new Error("Missing ReviewsProvider");
  return repository;
}
