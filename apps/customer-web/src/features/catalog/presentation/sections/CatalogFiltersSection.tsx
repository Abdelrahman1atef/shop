import { useState } from "react";
import { useLocale } from "@shop/core/i18n";
import { parsePrice } from "@shop/shared/domain/shop";
import { useShop } from "@shop/shared/state/use_shop";
import { filtersActive, useCatalogStore } from "../../state/catalog_store";

/** Cents to the text a price field shows. */
function text(cents?: number) {
  return cents === undefined ? "" : String(cents / 100);
}

/** Field text to cents, leaving an empty field as "no limit". */
function cents(value: string) {
  return value.trim() === "" ? undefined : parsePrice(value);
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
  // Price fields commit on blur, so typing a decimal is not fought by a re-render.
  const [resetCount, reset] = useState(0);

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
          key={"min-" + resetCount}
          inputMode="decimal"
          aria-label={t("Min price")}
          placeholder="0"
          defaultValue={text(filters.minPrice)}
          onBlur={(event) => setFilter("minPrice", cents(event.target.value))}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      </label>
      <label>
        {t("Max price")}
        <input
          key={"max-" + resetCount}
          inputMode="decimal"
          aria-label={t("Max price")}
          defaultValue={text(filters.maxPrice)}
          onBlur={(event) => setFilter("maxPrice", cents(event.target.value))}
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
          onClick={() => {
            clearFilters();
            reset((count) => count + 1);
          }}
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
