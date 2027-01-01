import { useEffect, useMemo, useState } from "react";
import { useLocale } from "@shop/core/i18n";
import {
  Button,
  Checkbox,
  Chip,
  Facet,
  Toolbar,
} from "@shop/core/ui";
import { parsePrice } from "@shop/shared/domain/shop";
import { beforeCutoff } from "@shop/shared/domain/dispatch";
import { useNow } from "@shop/shared/presentation/use_now";
import { useShop } from "@shop/shared/state/use_shop";
import { supplierById } from "@shop/shared/domain/suppliers";
import { useCategories } from "@shop/shared/state/use_categories";
import { catalogSource } from "@shop/shared/state/catalog";
import { filtersActive, useCatalogStore } from "../../state/catalog_store";
import { useCatalogFacets } from "../../state/use_catalog_facets";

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

/** A supplier's name for a facet or a chip; the id stands in when the seller is gone. */
function sellerNameOf(suppliers: Parameters<typeof supplierById>[0], id: string) {
  const seller = supplierById(suppliers, id);
  return seller ? seller.name : id;
}

/** How many brands the panel shows before it offers the rest. */
const brandsAtRest = 8;

/**
 * The catalogue's one control row: the filter panel's toggle, every applied
 * filter as a chip you can remove, and one clear-all. It spans the content
 * column and sits directly under the count and the sort, which is the row a
 * shopper reads to know what they are looking at.
 *
 * The panel below it holds the facets: category, brand with the count each
 * option would leave, the price range and availability. Each group opens and
 * closes on its own, so a long brand list never becomes a wall of controls.
 */
export function CatalogToolbarSection({
  showCategory,
  open,
  panelId,
}: {
  showCategory: boolean;
  /** Whether the facet panel is showing; the head row's Filters button owns it. */
  open: boolean;
  panelId: string;
}) {
  const { t, label, number, language } = useLocale();
  const { shop } = useShop();
  const filters = useCatalogStore((state) => state.filters);
  const setFilter = useCatalogStore((state) => state.setFilter);
  const clearFilters = useCatalogStore((state) => state.clearFilters);
  const [allBrands, setAllBrands] = useState(false);
  // "Arrives tomorrow" is only a promise the store can keep while today's courier has not been
  // collected, so the control says when it cannot be used instead of returning nothing.
  const now = useNow(60_000);
  const sameDay = beforeCutoff(now);
  // The store is the source of truth for the price fields, so a clear from anywhere (this row,
  // the empty panel, a new scope or a new search) puts the typed text back to what it holds.
  const [minText, setMinText] = useState(text(filters.minPrice));
  const [maxText, setMaxText] = useState(text(filters.maxPrice));
  useEffect(() => setMinText(text(filters.minPrice)), [filters.minPrice]);
  useEffect(() => setMaxText(text(filters.maxPrice)), [filters.maxPrice]);

  const facetsRead = useCatalogFacets(
    useCatalogStore((state) => state.scope),
    useCatalogStore((state) => state.search),
    filters,
  );
  const facets = facetsRead.facets;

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

  // The categories come from the API and fall back to the store's own list when it cannot
  // answer, so the filter list never empties because a request failed.
  const { categories: allCategories } = useCategories(language);
  const categories = allCategories.filter((category) => category.listed);
  const sellerName = (id: string) => sellerNameOf(shop.suppliers ?? [], id);
  /* One heading per option group: a glove size and a mirror size are two vocabularies, and a
     mixed list under one heading is a filter nobody can read. */
  const sizeGroups = useMemo(() => {
    const groups = new Map<string, { value: string; label: string; count: number }[]>();
    for (const facet of facets?.sizes ?? []) {
      const list = groups.get(facet.group) ?? [];
      list.push(facet);
      groups.set(facet.group, list);
    }
    return [...groups.entries()];
  }, [facets]);
  const brandCounts = new Map(
    (facets?.brands ?? []).map((facet) => [facet.value, facet.count]),
  );
  const categoryCounts = new Map(
    (facets?.categories ?? []).map((facet) => [facet.value, facet.count]),
  );
  /* The categories keep the shop's order until a filter leaves some of them empty: then the ones
     with something behind them come first, so a dimmed row never takes a visible slot while a
     live one waits. Same rule as every other facet. */
  const orderedCategories = useMemo(() => {
    if (!facets) return categories;
    const count = (id: string) => categoryCounts.get(id) ?? 0;
    return [...categories].sort(
      (a, b) =>
        Number(count(b.id) > 0) - Number(count(a.id) > 0) ||
        label(a).localeCompare(label(b)),
    );
  }, [categories, facets, categoryCounts, label]);
  const brands = facets
    ? facets.brands.map((facet) => facet.value)
    : [
        ...new Set(
          shop.products
            .filter((product) => product.status === "Published")
            .map((product) => product.brand),
        ),
      ].sort((a, b) => a.localeCompare(b));
  /**
   * What the headings count: the options that narrow this result.
   *
   * They used to count every option the catalogue has, including the ones with nothing behind
   * them, so a filtered panel read "Brand (6)" over four rows whose counts summed to five - three
   * numbers in one group and no way to reconcile them. The list still keeps every option, dimmed
   * and inert, so the panel does not move under a finger; the heading now says how many of them
   * are a choice here, and the number beside each row stays what it always was, the products
   * behind that option.
   */
  const liveBrands = facets
    ? brands.filter((brand) => (brandCounts.get(brand) ?? 0) > 0).length
    : brands.length;
  const liveCategories = facets
    ? orderedCategories.filter((category) => (categoryCounts.get(category.id) ?? 0) > 0).length
    : orderedCategories.length;
  const shownBrands = allBrands ? brands : brands.slice(0, brandsAtRest);
  const active = filtersActive(filters);
  const crossed =
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice;

  const chosenCategory = categories.find((c) => c.id === filters.category);
  const priceLabel = () => {
    const min = filters.minPrice;
    const max = filters.maxPrice;
    if (min !== undefined && max !== undefined)
      return `${number(min / 100)} – ${number(max / 100)}`;
    if (min !== undefined) return t("From {{price}}", { price: number(min / 100) });
    if (max !== undefined) return t("Up to {{price}}", { price: number(max / 100) });
    return "";
  };

  return (
    <>
      {active && (
        <Toolbar label={t("Applied filters")} className="catalog-toolbar">
          <div className="chips">
          {chosenCategory && (
            <Chip
              label={t("Category")}
              value={label(chosenCategory)}
              removeLabel={t("Remove the {{filter}} filter", {
                filter: t("Category"),
              })}
              onRemove={() => setFilter("category", undefined)}
            />
          )}
          {filters.brand && (
            <Chip
              label={t("Brand")}
              value={filters.brand}
              removeLabel={t("Remove the {{filter}} filter", {
                filter: t("Brand"),
              })}
              onRemove={() => setFilter("brand", undefined)}
            />
          )}
          {filters.size && (
            <Chip
              label={t("Size")}
              value={filters.size.slice(filters.size.indexOf("=") + 1)}
              removeLabel={t("Remove the {{filter}} filter", { filter: t("Size") })}
              onRemove={() => setFilter("size", undefined)}
            />
          )}
          {filters.packSize !== undefined && (
            <Chip
              label={t("Pack")}
              value={t("Pack of") + " " + number(filters.packSize)}
              removeLabel={t("Remove the {{filter}} filter", { filter: t("Pack") })}
              onRemove={() => setFilter("packSize", undefined)}
            />
          )}
          {filters.seller && (
            <Chip
              label={t("Seller")}
              value={sellerName(filters.seller)}
              removeLabel={t("Remove the {{filter}} filter", { filter: t("Seller") })}
              onRemove={() => setFilter("seller", undefined)}
            />
          )}
          {(filters.minPrice !== undefined ||
            filters.maxPrice !== undefined) && (
            <Chip
              label={t("Price")}
              value={priceLabel()}
              removeLabel={t("Remove the {{filter}} filter", {
                filter: t("Price"),
              })}
              onRemove={() => {
                setFilter("minPrice", undefined);
                setFilter("maxPrice", undefined);
              }}
            />
          )}
          {filters.nextDay && (
            <Chip
              label={t("Get it tomorrow")}
              removeLabel={t("Remove the {{filter}} filter", {
                filter: t("Get it tomorrow"),
              })}
              onRemove={() => setFilter("nextDay", false)}
            />
          )}
          {filters.inStock && (
            <Chip
              label={t("In stock only")}
              removeLabel={t("Remove the {{filter}} filter", {
                filter: t("In stock only"),
              })}
              onRemove={() => setFilter("inStock", false)}
            />
          )}
        </div>
          <Button variant="text" onClick={clearFilters}>
            {t("Clear all")}
          </Button>
        </Toolbar>
      )}
      {open && (
        <div className="facet-panel" id={panelId}>
          {facetsRead.failed && (
            <p role="alert" className="facet-note">
              {t("The counts could not be loaded.")}{" "}
              <button type="button" className="text-link" onClick={facetsRead.retry}>
                {t("Retry")}
              </button>
            </p>
          )}
          {showCategory && (
            <Facet title={t("Category")} count={liveCategories}>
              <div role="radiogroup" aria-label={t("Category")}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!filters.category}
                  className="facet__option"
                  onClick={() => setFilter("category", undefined)}
                >
                  <span>{t("All categories")}</span>
                  {facets && <small>{number(facets.total)}</small>}
                </button>
                {orderedCategories.map((category) => {
                  const count = categoryCounts.get(category.id) ?? 0;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      role="radio"
                      aria-checked={filters.category === category.id}
                      className="facet__option"
                      disabled={!!facets && count === 0}
                      onClick={() => setFilter("category", category.id)}
                    >
                      <span>{label(category)}</span>
                      {facets && <small>{number(count)}</small>}
                    </button>
                  );
                })}
              </div>
            </Facet>
          )}
          <Facet title={t("Brand")} count={liveBrands}>
            <div role="radiogroup" aria-label={t("Brand")}>
              <button
                type="button"
                role="radio"
                aria-checked={!filters.brand}
                className="facet__option"
                onClick={() => setFilter("brand", undefined)}
              >
                <span>{t("All brands")}</span>
                {facets && <small>{number(facets.total)}</small>}
              </button>
              {shownBrands.map((brand) => {
                const count = brandCounts.get(brand) ?? 0;
                return (
                  <button
                    key={brand}
                    type="button"
                    role="radio"
                    aria-checked={filters.brand === brand}
                    className="facet__option"
                    disabled={!!facets && count === 0}
                    onClick={() => setFilter("brand", brand)}
                  >
                    <span>{brand}</span>
                    {facets && <small>{number(count)}</small>}
                  </button>
                );
              })}
              {brands.length > brandsAtRest && (
                <button
                  type="button"
                  className="facet__more"
                  aria-expanded={allBrands}
                  onClick={() => setAllBrands((state) => !state)}
                >
                  {allBrands
                    ? t("Show fewer brands")
                    : t("Show all {{count}} brands", {
                        count: number(brands.length),
                      })}
                </button>
              )}
            </div>
          </Facet>
          {sizeGroups.map(([group, values]) => (
            <Facet key={group} title={t(group)} count={values.length}>
              <div role="radiogroup" aria-label={t(group)}>
                {values.map((facet) => (
                  <button
                    key={facet.value}
                    type="button"
                    role="radio"
                    aria-checked={filters.size === facet.value}
                    className="facet__option"
                    disabled={facet.count === 0}
                    onClick={() => setFilter("size", facet.value)}
                  >
                    <span>{facet.label}</span>
                    <small>{number(facet.count)}</small>
                  </button>
                ))}
              </div>
            </Facet>
          ))}
          {!!facets?.packs.length && (
            <Facet title={t("Pack")} count={facets.packs.length}>
              <div role="radiogroup" aria-label={t("Pack")}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={filters.packSize === undefined}
                  className="facet__option"
                  onClick={() => setFilter("packSize", undefined)}
                >
                  <span>{t("All packs")}</span>
                  <small>{number(facets.total)}</small>
                </button>
                {facets.packs.map((facet) => (
                  <button
                    key={facet.value}
                    type="button"
                    role="radio"
                    aria-checked={filters.packSize === Number(facet.value)}
                    className="facet__option"
                    disabled={facet.count === 0}
                    onClick={() => setFilter("packSize", Number(facet.value))}
                  >
                    <span>
                      {t("Pack of")} {number(Number(facet.value))}
                    </span>
                    <small>{number(facet.count)}</small>
                  </button>
                ))}
              </div>
            </Facet>
          )}
          {!!facets?.sellers.length && (
            <Facet title={t("Seller")} count={facets.sellers.length}>
              <div role="radiogroup" aria-label={t("Seller")}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!filters.seller}
                  className="facet__option"
                  onClick={() => setFilter("seller", undefined)}
                >
                  <span>{t("All sellers")}</span>
                  <small>{number(facets.total)}</small>
                </button>
                {facets.sellers.map((facet) => (
                  <button
                    key={facet.value}
                    type="button"
                    role="radio"
                    aria-checked={filters.seller === facet.value}
                    className="facet__option"
                    disabled={facet.count === 0}
                    onClick={() => setFilter("seller", facet.value)}
                  >
                    <span>{sellerName(facet.value)}</span>
                    <small>{number(facet.count)}</small>
                  </button>
                ))}
              </div>
            </Facet>
          )}
          <Facet title={t("Price")}>
            <div className="facet__price">
              <label className="field">
                <span className="field__label">{t("Min price")}</span>
                <input
                  inputMode="decimal"
                  aria-label={t("Min price")}
                  placeholder={t("0")}
                  value={minText}
                  onChange={(event) => setMinText(event.target.value)}
                  onBlur={(event) =>
                    commit("minPrice", event.target.value, setMinText)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}
                />
              </label>
              <label className="field">
                <span className="field__label">{t("Max price")}</span>
                <input
                  inputMode="decimal"
                  aria-label={t("Max price")}
                  value={maxText}
                  onChange={(event) => setMaxText(event.target.value)}
                  onBlur={(event) =>
                    commit("maxPrice", event.target.value, setMaxText)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}
                />
              </label>
            </div>
            {crossed && (
              <p className="warning" role="alert">
                {t("The minimum price is above the maximum.")}
              </p>
            )}
          </Facet>
          {/* The API takes a category, a search, a brand and a price range. It answers neither
              "arrives tomorrow" nor "in stock only", so the panel does not offer a control that
              would narrow nothing and claim to have narrowed something. */}
          {catalogSource() === "demo" && (
          <Facet title={t("Delivery")}>
            <Checkbox
              label={t("Get it tomorrow")}
              checked={!!filters.nextDay}
              disabled={!sameDay}
              onChange={(checked) => setFilter("nextDay", checked)}
            />
            <p className="muted">
              <small>
                {sameDay
                  ? t("Only sellers that can still hand it to the courier today.")
                  : t("Today's dispatch has closed. This filter opens again tomorrow morning.")}
              </small>
            </p>
          </Facet>
          )}
          {catalogSource() === "demo" && (
          <Facet title={t("Availability")}>
            <Checkbox
              label={t("In stock only")}
              checked={filters.inStock}
              onChange={(checked) => setFilter("inStock", checked)}
            />
          </Facet>
          )}
        </div>
      )}
    </>
  );
}
