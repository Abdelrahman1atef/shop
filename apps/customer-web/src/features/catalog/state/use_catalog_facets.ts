import { useRead } from "@shop/core/query/use_read";
import { queryKeys } from "@shop/core/query/query_keys";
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
export type CatalogFacetsRead = {
  facets?: CatalogFacets;
  /** No counts yet: the panel shows its options without numbers rather than wrong ones. */
  loading: boolean;
  /** The counts could not be read. The panel says so instead of looking like a shop with none. */
  failed: boolean;
  retry: () => void;
};

export function useCatalogFacets(
  scope: CatalogScope,
  search: string,
  filters: CatalogFilters,
): CatalogFacetsRead {
  const repository = useCatalogRepository();
  const { shop } = useShop();
  // The counts are the expensive part of a filter change: two passes over the whole catalogue.
  // They are cached per scope and filter set, and every panel that asks for the same set shares
  // the one answer. The read is subscribed, so counts that arrive later reach the panel.
  const read = useRead(
    [...queryKeys.catalog.list(scope), "facets", search, filters],
    () => repository.facets({ scope, search, sort: "Featured", filters }),
    { staleTime: 10_000, revision: shop },
  );
  return {
    facets: read.status === "success" ? read.value : undefined,
    loading: read.status === "loading",
    failed: read.status === "error" || Boolean(read.status === "success" && read.refreshFailure),
    retry: read.retry,
  };
}
