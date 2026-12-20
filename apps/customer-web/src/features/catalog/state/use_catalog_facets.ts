import { useMemo } from "react";
import { useShop } from "@shop/shared/state/use_shop";
import { useCatalogRepository } from "../di/catalog_di";
import type { CatalogScope } from "../data/model/enums/collections";
import type {
  CatalogFacets,
  CatalogFilters,
} from "../data/model/responses/catalog_products";

/**
 * The counts the filter panel prints. They come from the repository rather than
 * from the page of products the screen happens to hold, so a count describes the
 * whole result set and not the twenty-five cards on screen.
 *
 * A datasource that answers later (the API) has no counts on the first paint;
 * the panel then shows its options without numbers rather than wrong ones.
 */
export function useCatalogFacets(
  scope: CatalogScope,
  search: string,
  filters: CatalogFilters,
): CatalogFacets | undefined {
  const repository = useCatalogRepository();
  const { shop } = useShop();
  return useMemo(() => {
    const answer = repository.facets({
      scope,
      search,
      sort: "Featured",
      filters,
    });
    if (answer instanceof Promise) return undefined;
    return answer.isOk() ? answer.value : undefined;
  }, [repository, scope, search, filters, shop]);
}
