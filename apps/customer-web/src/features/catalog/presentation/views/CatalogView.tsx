import { useEffect, useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "@shop/shared/state/use_shop";
import {
  collections,
  isCollection,
  sortOrders,
  type CatalogScope,
} from "../../data/model/enums/collections";
import { useCatalogStore } from "../../state/catalog_store";
import { Pager } from "@shop/shared/presentation/widgets/Pager";
import { useCatalogScreen } from "../../state/use_catalog_screen";
import { ProductGridSection } from "@shop/shared/presentation/widgets/product/ProductGridSection";
import { useStorefrontNavigation } from "@shop/shared/presentation/navigation/storefront_navigation";

function useKnownScope(fixed?: CatalogScope): CatalogScope | undefined {
  const { collection } = useParams();
  const { shop } = useShop();
  return useMemo(() => {
    if (fixed) return fixed;
    const name = decodeURIComponent(collection ?? "");
    if (shop.categories.some((c) => c.id === name)) return name as CatalogScope;
    if (isCollection(name) || name === "Wishlist") return name as CatalogScope;
    return undefined;
  }, [fixed, collection, shop.categories]);
}

export function CatalogView({ scope: fixed }: { scope?: CatalogScope }) {
  const { t, label } = useLocale();
  const { shop } = useShop();
  const [params] = useSearchParams();
  const scope = useKnownScope(fixed);
  const search = scope === "Search results" ? (params.get("q") ?? "") : "";
  const sort = useCatalogStore((state) => state.sort);
  const setSort = useCatalogStore((state) => state.setSort);
  const page = useCatalogStore((state) => state.page);
  const setPage = useCatalogStore((state) => state.setPage);
  const screen = useCatalogScreen(scope ?? "Home", search, sort, page);
  const { openScope } = useStorefrontNavigation();
  const navigate = useNavigate();
  const { collection: segment } = useParams();
  const custom = (segment ?? "").startsWith("cat-");
  useEffect(() => {
    if (!scope && custom) navigate("/", { replace: true });
  }, [scope, custom, navigate]);
  useEffect(() => {
    setSort("Featured");
  }, [scope, search, setSort]);
  const category = shop.categories.find((c) => c.id === scope);
  const products = screen.status === "success" ? screen.products : [];
  const emptySearch = scope === "Search results" && search.trim() === "";
  return (
    <section>
      <button className="text-link" onClick={() => openScope("Home")}>
        {t("Home")}
      </button>
      <div className="between heading catalog-heading">
        <h1>
          {category ? label(category) : t(scope ?? "Home")}{" "}
          {screen.status === "success" && !emptySearch && (
            <small>({products.length})</small>
          )}
        </h1>
        {products.length > 0 && !emptySearch && (
        <select
          aria-label={t("Sort by")}
          value={sort}
          onChange={(e) => setSort(e.target.value as (typeof sortOrders)[number])}
        >
          {sortOrders.map((option) => (
            <option key={option} value={option}>
              {t(option)}
            </option>
          ))}
        </select>
        )}
      </div>
      {screen.status === "loading" && (
        <p className="muted empty" role="status">
          {t("Loading products…")}
        </p>
      )}
      {screen.status === "error" && (
        <p className="warning" role="alert">
          {t("We could not load the products. Reload to try again.")}
        </p>
      )}
      {screen.status === "success" && emptySearch && (
        <p className="muted empty" role="status">
          {t("Search for a product to see results.")}
        </p>
      )}
      {screen.status === "success" && !emptySearch && (
        <>
          <ProductGridSection
            products={products}
            packages={scope === "Packages"}
            offers={scope === "Offers"}
            empty={
              scope === "Wishlist" ? t("Your wishlist is empty.") : undefined
            }
          />
          <Pager page={page} pageSize={24} total={screen.total} onPage={setPage} />
          {!products.length && (
            <button className="primary" onClick={() => openScope("Shop all")}>
              {scope === "Wishlist" ? t("Browse the catalogue") : t("Shop all")}
            </button>
          )}
        </>
      )}
      {collections.includes(scope as (typeof collections)[number]) ? null : null}
    </section>
  );
}
