import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useShopRepository } from "../../../di/shared_di";
import { ReviewsLocalDataSource } from "../data/data_source/local/reviews_local_data_source";
import { ReviewsRepositoryImpl } from "../data/repo/reviews_repository_impl";
import type { ReviewsRepository } from "../data/repo/reviews_repository";

const ReviewsContext = createContext<ReviewsRepository | null>(null);

/**
 * `repository` is a test seam: the composition root passes nothing and the provider builds the
 * local implementation, while a test can pass a repository that answers late or fails.
 */
export function ReviewsProvider({
  children,
  repository: injected,
}: {
  children: ReactNode;
  repository?: ReviewsRepository;
}) {
  const shop = useShopRepository();
  const repository = useMemo(
    () =>
      injected ?? new ReviewsRepositoryImpl(new ReviewsLocalDataSource(shop)),
    [shop, injected],
  );
  return (
    <ReviewsContext.Provider value={repository}>
      {children}
    </ReviewsContext.Provider>
  );
}

export function useReviewsRepository(): ReviewsRepository {
  const repository = useContext(ReviewsContext);
  if (!repository) throw new Error("Missing ReviewsProvider");
  return repository;
}
