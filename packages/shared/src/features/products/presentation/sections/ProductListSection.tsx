import { Search } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../../../state/use_shop";
import { statuses, type Product, type Role } from "../../../../domain/shop";
import { useProductsStore } from "../../state/products_store";
import { useProductsScreen } from "../../state/use_products_screen";
import { ProductRow } from "../widgets/ProductRow";
import { Pager } from "../../../../presentation/widgets/Pager";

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
  const { t } = useLocale();
  const { shop } = useShop();
  const admin = role === "admin";
  const { owner, status, query, page, setOwner, setStatus, setQuery, setPage } = useProductsStore();
  const screen = useProductsScreen(role, { allOwners, limit, status: fixedStatus });
  const products = screen.status === "success" ? screen.products : [];
  const all = shop.products.filter((p) => admin || p.owner === role);
  return (
    <div className="panel listings">
      {admin && !limit && (
        <div className="owner-tabs" role="group" aria-label={t("Product owner")}>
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
                {key === "all"
                  ? all.length
                  : all.filter((p) => p.owner === key).length}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="between tools" hidden={!!fixedStatus}>
        <label className="inline">
          <Search size={18} />
          <input
            type="search"
            aria-label={t("Search products")}
            placeholder={t("Search products")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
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
      </div>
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
      {!products.length && <p className="muted">{t("No products found.")}</p>}
      {!limit && !fixedStatus && screen.status === "success" && (
        <Pager
          page={page}
          pageSize={24}
          total={screen.total}
          onPage={setPage}
        />
      )}
    </div>
  );
}
