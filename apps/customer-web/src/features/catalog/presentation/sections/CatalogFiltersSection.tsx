import { useEffect, useState } from "react";
import { useLocale } from "@shop/core/i18n";
import { parsePrice } from "@shop/shared/domain/shop";
import { useShop } from "@shop/shared/state/use_shop";
import { filtersActive, useCatalogStore } from "../../state/catalog_store";

/** Cents to the text a price field shows. */
function text(cents?: number) {
  return cents === undefined ? "" : String(cents / 100);
}

/**
 * Field text to cents. Separators and currency marks are dropped before parsing, so a pasted
 * "1,000" is a limit of 1,000 rather than a rejected field. An empty or unusable field means
 * no limit.
 */
function cents(value: string) {
  const cleaned = value.replace(/[^\d.]/g, "");
  return /^\d{1,6}(\.\d{1,2})?$/.test(cleaned)
    ? parsePrice(cleaned)
    : undefined;
}

/**
 * The catalog's filters: brand, price range and availability everywhere, plus a
 * category when the scope is not already one. Each field commits to the store,
 * which goes back to the first page so the shopper never sits on a page that
 * the new result set no longer has.
 */
export function CatalogFiltersSection({
  showCategory,
}: {
  showCategory: boolean;
}) {
  const { t, label } = useLocale();
  const { shop } = useShop();
  const filters = useCatalogStore((state) => state.filters);
  const setFilter = useCatalogStore((state) => state.setFilter);
  const clearFilters = useCatalogStore((state) => state.clearFilters);
  // The store is the source of truth for the price fields, so a clear from anywhere (this row,
  // the empty panel, a new scope or a new search) puts the typed text back to what it holds.
  const [minText, setMinText] = useState(text(filters.minPrice));
  const [maxText, setMaxText] = useState(text(filters.maxPrice));
  useEffect(() => setMinText(text(filters.minPrice)), [filters.minPrice]);
  useEffect(() => setMaxText(text(filters.maxPrice)), [filters.maxPrice]);

  /** Commits a price field to the store, then shows what the store holds. */
  const commit = (
    key: "minPrice" | "maxPrice",
    value: string,
    show: (next: string) => void,
  ) => {
    const next = cents(value);
    show(text(next));
    if (next !== filters[key]) setFilter(key, next);
  };

  const categories = shop.categories.filter((category) => category.listed);
  const brands = [
    ...new Set(
      shop.products
        .filter((product) => product.status === "Published")
        .map((product) => product.brand),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const active = filtersActive(filters);
  const crossed =
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice;

  return (
    <div className="catalog-filters">
      {showCategory && (
        <label>
          {t("Category")}
          <select
            aria-label={t("Filter by category")}
            value={filters.category ?? ""}
            onChange={(event) =>
              setFilter("category", event.target.value || undefined)
            }
          >
            <option value="">{t("All categories")}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {label(category)}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        {t("Brand")}
        <select
          aria-label={t("Filter by brand")}
          value={filters.brand ?? ""}
          onChange={(event) =>
            setFilter("brand", event.target.value || undefined)
          }
        >
          <option value="">{t("All brands")}</option>
          {brands.map((brand) => (
            <option key={brand} value={brand}>
              {brand}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Min price")}
        <input
          inputMode="decimal"
          aria-label={t("Min price")}
          placeholder={t("0")}
          value={minText}
          onChange={(event) => setMinText(event.target.value)}
          onBlur={(event) => commit("minPrice", event.target.value, setMinText)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </label>
      <label>
        {t("Max price")}
        <input
          inputMode="decimal"
          aria-label={t("Max price")}
          value={maxText}
          onChange={(event) => setMaxText(event.target.value)}
          onBlur={(event) => commit("maxPrice", event.target.value, setMaxText)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={filters.inStock}
          onChange={(event) => setFilter("inStock", event.target.checked)}
        />
        {t("In stock only")}
      </label>
      {active && (
        <button
          type="button"
          className="text-link clear"
          onClick={clearFilters}
        >
          {t("Clear filters")}
        </button>
      )}
      {crossed && (
        <p className="warning" role="alert">
          {t("The minimum price is above the maximum.")}
        </p>
      )}
    </div>
  );
}
