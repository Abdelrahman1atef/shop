import { useEffect, useId, useMemo, useState } from "react";
import { ArrowUpDown, SlidersHorizontal } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { Button, Select, SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { useShop } from "@shop/shared/state/use_shop";
import { useCategories } from "@shop/shared/state/use_categories";
import { catalogSource } from "@shop/shared/state/catalog";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import {
  isCollection,
  sortOrdersFor,
  defaultSortFor,
  type CatalogScope,
  type SortOrder,
} from "../../data/model/enums/collections";
import {
  activeFilterCount,
  filtersActive,
  useCatalogStore,
} from "../../state/catalog_store";
import {
  Pagination,
  usePageSize,
} from "@shop/shared/presentation/widgets/Pagination";
import { useCatalogScreen } from "../../state/use_catalog_screen";
import { ProductGridSection } from "@shop/shared/presentation/widgets/product/ProductGridSection";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";
import { CatalogToolbarSection } from "../sections/CatalogToolbarSection";
import "../styles/catalog.css";



function useKnownScope(fixed?: CatalogScope): CatalogScope | undefined {
  const { collection } = useParams();
  const { language } = useLocale();
  // A category the navigation offers is one this route knows: the list comes from the API, so
  // resolving the scope against the demo store's own ids would drop every API category to the
  // "Home" fallback and show the whole catalogue under the wrong heading.
  const { categories, from } = useCategories(language);
  const { shop } = useShop();
  return useMemo(() => {
    if (fixed) return fixed;
    const name = decodeURIComponent(collection ?? "");
    // The API's list counts only when the API answered; otherwise the store's own list is the
    // one that is live, and a category it has just dropped must stop being a route.
    const known =
      shop.categories.some((c) => c.id === name) ||
      (from === "api" && categories.some((c) => c.id === name));
    if (known) return name as CatalogScope;
    if (isCollection(name) || name === "Wishlist") return name as CatalogScope;
    return undefined;
  }, [fixed, collection, categories, from, shop.categories]);
}

export function CatalogView({ scope: fixed }: { scope?: CatalogScope }) {
  const { t, label, number } = useLocale();
  const { shop } = useShop();
  const [params, setParams] = useSearchParams();
  const scope = useKnownScope(fixed);
  const search = scope === "Search results" ? (params.get("q") ?? "") : "";
  const sort = useCatalogStore((state) => state.sort);
  // The sorts the source honours: the API has no "Featured" and no sales figure to rank by.
  const source = catalogSource();
  const setSort = useCatalogStore((state) => state.setSort);
  const filters = useCatalogStore((state) => state.filters);
  const clearFilters = useCatalogStore((state) => state.clearFilters);
  const page = useCatalogStore((state) => state.page);
  const setPage = useCatalogStore((state) => state.setPage);
  const [pageSize, setPageSize] = usePageSize("catalog", 25);
  const screen = useCatalogScreen(
    scope ?? "Home",
    search,
    sort,
    filters,
    page,
    pageSize,
  );
  const { openScope } = useStorefrontNavigation();
  const navigate = useNavigate();
  const { collection: segment } = useParams();
  const custom = (segment ?? "").startsWith("cat-");
  useEffect(() => {
    if (!scope && custom) navigate("/", { replace: true });
  }, [scope, custom, navigate]);
  // A new scope or a new search is a new result set: back to the first page, the default
  // order and no filters, so nothing carries over from the list the shopper just left.
  useEffect(() => {
    setSort(defaultSortFor(source));
    clearFilters();
  }, [scope, search, setSort, clearFilters, source]);
  // A store that was holding "Featured" when the API catalogue arrived keeps a value the control
  // no longer offers; settle it on the nearest honest one rather than showing a blank select.
  useEffect(() => {
    if (!sortOrdersFor(source).includes(sort)) setSort(defaultSortFor(source));
  }, [sort, source, setSort]);

  // A page that no longer exists is not a result set: land on the last page that does, so the
  // panel, the count and the pager never disagree.
  const total = screen.status === "success" ? screen.total : 0;
  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);
  useEffect(() => {
    if (screen.status === "success" && page > lastPage) setPage(lastPage);
  }, [screen.status, page, lastPage, setPage]);

  const category = shop.categories.find((c) => c.id === scope);
  const products = screen.status === "success" ? screen.products : [];
  const emptySearch = scope === "Search results" && search.trim() === "";
  const active = filtersActive(filters);
  const activeCount = activeFilterCount(filters);
  const [panelOpen, setPanelOpen] = useState(false);
  const panelId = useId();

  // An empty list means three different things, and the copy says which one.
  const empty = emptySearch
    ? {
        title: t("Search for a product to see results."),
        detail: t("Type a product, a brand or a use in the search box."),
      }
    : active
      ? {
          title: t("No products match these filters."),
          detail: t("Remove one filter to widen the list."),
          action: { label: t("Clear filters"), onClick: clearFilters },
        }
      : scope === "Wishlist"
        ? {
            title: t("Your wishlist is empty."),
            detail: t("Tap the heart on a product to keep it here."),
            action: {
              label: t("Browse the catalogue"),
              onClick: () => openScope("Shop all"),
            },
          }
        : scope === "Search results"
          ? {
              // A search that found nothing needs a way out of the search, not a
              // link to the same empty result.
              title: t("No products match your search."),
              detail: t("Try a shorter word, or a brand name."),
              action: {
                label: t("Clear search"),
                primary: true,
                onClick: () => {
                  clearFilters();
                  setParams({}, { replace: true });
                },
              },
              secondary: {
                label: t("Shop all"),
                onClick: () => openScope("Shop all"),
              },
            }
          : {
              title: t("No products found."),
              detail: t("Try another collection from the menu."),
              action: {
                label: t("Shop all"),
                onClick: () => openScope("Shop all"),
              },
            };

  return (
    <section>
      <button className="text-link" onClick={() => openScope("Home")}>
        {t("Home")}
      </button>
      <div className="catalog-heading catalog-head">
        <h1>
          {category ? label(category) : t(scope ?? "Home")}{" "}
          {screen.status === "success" && !emptySearch && (
            <small>({number(screen.total)})</small>
          )}
        </h1>
        {!emptySearch && (
          <div className="catalog-heading__controls">
            <Button
              variant="secondary"
              onClick={() => setPanelOpen((state) => !state)}
              aria-expanded={panelOpen}
              aria-controls={panelId}
            >
              <SlidersHorizontal size={16} aria-hidden />
              {t("Filters")}
              {activeCount > 0 && (
                <span className="toolbar__badge">{number(activeCount)}</span>
              )}
            </Button>
          {screen.status === "success" && (
          <div className="catalog-heading__sort">
            <Select
              label={t("Sort by")}
              caption={t("Sort by")}
              icon={<ArrowUpDown size={16} aria-hidden />}
              value={sort}
              onChange={(value) => setSort(value as SortOrder)}
              options={sortOrdersFor(source).map((option) => ({
                value: option,
                label: t(option),
              }))}
            />
          </div>
          )}
          </div>
        )}
      </div>
      {!emptySearch && (
        <CatalogToolbarSection
          showCategory={!category}
          open={panelOpen}
          panelId={panelId}
        />
      )}
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading products…")}>
            <SkeletonCards count={8} />
          </SkeletonGroup>
        }
        empty={products.length === 0 ? empty : undefined}
        errorTitle={t("We could not load the products.")}
        onRetry={screen.retry}
        retryLabel={t("Retry")}
      >
        <ProductGridSection
          products={products}
          packages={scope === "Packages"}
          offers={scope === "Offers"}
        />
      </ScreenState>
      {screen.status === "success" && !emptySearch && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={screen.total}
          onPage={setPage}
          onPageSize={(size) => {
            setPageSize(size);
            setPage(0);
          }}
          label={t("Product pages")}
        />
      )}
    </section>
  );
}
