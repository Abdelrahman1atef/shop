import { Search } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { SkeletonGroup, SkeletonRows, Toolbar, ToolbarField } from "@shop/core/ui";
import { ScreenState } from "../../../../presentation/widgets/ScreenState";
import { useShop, useShopReload } from "../../../../state/use_shop";
import { statuses, type Product, type Role } from "../../../../domain/shop";
import { useProductsStore } from "../../state/products_store";
import { useProductsScreen } from "../../state/use_products_screen";
import { ProductRow } from "../widgets/ProductRow";
import {
  Pagination,
  usePageSize,
} from "../../../../presentation/widgets/Pagination";

export function ProductListSection({
  role,
  paused,
  limit,
  fixedStatus,
  allOwners,
  onEdit,
  onReject,
}: {
  role: Role;
  paused: boolean;
  limit?: number;
  fixedStatus?: string;
  /** The overview shows every owner's products, whatever filter the products screen left behind. */
  allOwners?: boolean;
  onEdit: (product: Product) => void;
  onReject: (product: Product) => void;
}) {
  const { t, number } = useLocale();
  const { shop } = useShop();
  const reload = useShopReload();
  const admin = role === "admin";
  const { owner, status, query, page, setOwner, setStatus, setQuery, setPage } =
    useProductsStore();
  const [pageSize, setPageSize] = usePageSize("products", 25);
  const screen = useProductsScreen(role, {
    allOwners,
    limit,
    status: fixedStatus,
    page,
    pageSize,
  });
  const products = screen.status === "success" ? screen.products : [];
  const all = shop.products.filter((p) => admin || p.owner === role);
  // A narrowed list that comes back empty is not the same as a list that never had anything.
  // An owner tab narrows as surely as a search: "My products" empty while All products holds
  // thousands is a narrowed list, not a store with nothing in it.
  const narrowed =
    Boolean(query.trim()) ||
    (!fixedStatus && status !== "All") ||
    (admin && !limit && owner !== "all");
  const empty = fixedStatus
    ? { title: t("No products waiting for review.") }
    : narrowed
      ? {
          title: t("No products match these filters."),
          action: {
            label: t("Clear filters"),
            onClick: () => {
              setQuery("");
              setStatus("All");
              if (admin) setOwner("all");
            },
          },
        }
      : {
          title: t("No products yet."),
          detail: t("Products added here appear in this list."),
        };
  return (
    <div className="panel listings">
      {admin && !limit && (
        <div
          className="owner-tabs"
          role="group"
          aria-label={t("Product owner")}
        >
          {(
            [
              ["admin", "My products"],
              ["supplier", "Supplier products"],
              ["all", "All products"],
            ] as const
          ).map(([key, name]) => (
            <button
              key={key}
              className="inline"
              aria-pressed={owner === key}
              onClick={() => {
                setOwner(key);
                setStatus("All");
                setQuery("");
              }}
            >
              {t(name)}
              <span>
                {number(
                  key === "all"
                    ? all.length
                    : all.filter((p) => p.owner === key).length,
                )}
              </span>
            </button>
          ))}
        </div>
      )}
      <Toolbar
        label={t("Search and filter products")}
        className="listings-toolbar"
        hidden={!!fixedStatus}
      >
        <ToolbarField label={t("Search")} wide>
          <span className="search-field">
            <Search size={18} aria-hidden />
            <input
              type="search"
              aria-label={t("Search products")}
              placeholder={t("Search products")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </span>
        </ToolbarField>
        <ToolbarField label={t("Status")}>
          <select
            aria-label={t("Status")}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {["All", ...statuses].map((option) => (
              <option value={option} key={option}>
                {t(option)}
              </option>
            ))}
          </select>
        </ToolbarField>
      </Toolbar>
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading products…")}>
            <SkeletonRows count={6} />
          </SkeletonGroup>
        }
        empty={!products.length ? empty : undefined}
        errorTitle={t("We could not load the products.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
        <div className="record table-head">
          {["Product", "Price", "Stock", "Status", "Actions"].map((column) => (
            <span key={column}>{t(column)}</span>
          ))}
        </div>
        {products.map((product) => (
          <ProductRow
            key={product.id}
            product={product}
            role={role}
            paused={paused}
            onEdit={() => onEdit(product)}
            onReject={() => onReject(product)}
          />
        ))}
      </ScreenState>
      {!limit && screen.status === "success" && (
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
    </div>
  );
}
