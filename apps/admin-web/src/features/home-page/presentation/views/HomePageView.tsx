import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowDown, ArrowUp, PenLine, Search, X } from "lucide-react";
import { AppSwitch, SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { useLocale } from "@shop/core/i18n";
import { routeNames } from "@shop/core/router/route_names";
import { WorkspaceTitle } from "@shop/shared/presentation/widgets/WorkspaceTitle";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { useShop, useShopReload } from "@shop/shared/state/use_shop";
import type { HomeSection, HomeSectionId } from "@shop/shared/domain/home";
import type { CatalogCategory, Product } from "@shop/shared/domain/shop";
import { useHomePageScreen } from "../../state/use_home_page_screen";
import "../styles/home-page.css";

/** The store's own name for a row, which is also the heading a person sees when none is written. */
const rowNames: Record<HomeSectionId, string> = {
  hero: "Main banner",
  categories: "Shop by category",
  recentlyViewed: "Recently viewed",
  buyAgain: "Buy again",
  followedSellers: "From suppliers you follow",
  bestSellers: "Best sellers",
};

export function HomePageView() {
  const { t } = useLocale();
  return (
    <>
      <WorkspaceTitle title={t("Home page")} />
      <HomeRows />
    </>
  );
}

function HomeRows() {
  const screen = useHomePageScreen();
  const reload = useShopReload();
  const { t } = useLocale();
  const [editing, edit] = useState<HomeSectionId | null>(null);
  return (
    <div className="panel stack home-page">
      <p className="muted">
        {t(
          "Rows appear on the storefront home page in this order. A hidden row is not shown at all.",
        )}
      </p>
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading the home page rows…")}>
            <SkeletonCards count={3} height={120} />
          </SkeletonGroup>
        }
        errorTitle={t("We could not load the home page.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
        {screen.status === "success" && (
          <div className="stack home-rows">
            {screen.sections.map((section, index) => (
              <RowCard
                key={section.id}
                section={section}
                first={index === 0}
                last={index === screen.sections.length - 1}
                categories={screen.categories}
                products={screen.products}
                editing={editing === section.id}
                edit={() => edit(editing === section.id ? null : section.id)}
              />
            ))}
          </div>
        )}
      </ScreenState>
    </div>
  );
}

function RowCard({
  section,
  first,
  last,
  categories,
  products,
  editing,
  edit,
}: {
  section: HomeSection;
  first: boolean;
  last: boolean;
  categories: CatalogCategory[];
  products: Pick<Product, "id" | "name" | "ar" | "status">[];
  editing: boolean;
  edit: () => void;
}) {
  const { send } = useShop();
  const navigate = useNavigate();
  const { t, label, number } = useLocale();
  const name = t(rowNames[section.id]);
  const written = label({ name: section.title.en, ar: section.title.ar });
  const summary = useMemo(() => {
    if (section.id === "categories") {
      // What the row will actually render: the picks (or every listed category) cut to its size.
      const listed = categories.filter((c) => c.listed).length;
      const chosen = section.categories.length || listed;
      const shown = Math.min(chosen, section.limit);
      return `${t("Shows")} ${number(shown)} ${t("of")} ${number(categories.length)} ${t("categories")}`;
    }
    if (section.id === "bestSellers" && section.products.length)
      return `${number(section.products.length)} ${t("picked products")}`;
    if (section.id === "hero")
      return `${number(section.limit)} ${t("slides")}`;
    return `${t("Shows up to")} ${number(section.limit)} ${t("items")}`;
  }, [section, categories, number, t]);
  return (
    <article className="panel home-row" data-row={section.id}>
      <div className="between">
        <div className="inline">
          <strong>{name}</strong>
          <span className={"pill " + (section.visible ? "Published" : "Hidden")}>
            {t(section.visible ? "Shown" : "Hidden")}
          </span>
          {written && written !== name && <small>{written}</small>}
        </div>
        <div className="inline row-controls">
          <AppSwitch
            label={t("Show this row") + " " + name}
            checked={section.visible}
            onChange={(visible) =>
              send(
                { type: "homeSection", role: "admin", section: { ...section, visible } },
                "Row saved",
              )
            }
          />
          <button
            className="icon"
            aria-label={t("Move up") + " " + name}
            title={t("Move up")}
            disabled={first}
            onClick={() =>
              send({ type: "moveHomeSection", role: "admin", id: section.id, step: -1 })
            }
          >
            <ArrowUp size={17} />
          </button>
          <button
            className="icon"
            aria-label={t("Move down") + " " + name}
            title={t("Move down")}
            disabled={last}
            onClick={() =>
              send({ type: "moveHomeSection", role: "admin", id: section.id, step: 1 })
            }
          >
            <ArrowDown size={17} />
          </button>
          <button className="text-link" aria-expanded={editing} onClick={edit}>
            <PenLine size={16} />
            {t(editing ? "Close" : "Edit")}
          </button>
        </div>
      </div>
      <small className="muted">{summary}</small>
      {section.id === "hero" && (
        <small className="muted">
          {t("The slides themselves are edited in Home banners.")}{" "}
          <button
            className="text-link"
            onClick={() => navigate(routeNames.admin.banners)}
          >
            {t("Home banners")}
          </button>
        </small>
      )}
      {editing && (
        <RowEditor
          section={section}
          categories={categories}
          products={products}
          close={edit}
        />
      )}
    </article>
  );
}

function RowEditor({
  section,
  categories,
  products,
  close,
}: {
  section: HomeSection;
  categories: CatalogCategory[];
  products: Pick<Product, "id" | "name" | "ar" | "status">[];
  close: () => void;
}) {
  const { send } = useShop();
  const { t, label, number } = useLocale();
  const [draft, setDraft] = useState<HomeSection>(section);
  const dirty = JSON.stringify(draft) !== JSON.stringify(section);
  const set = (patch: Partial<HomeSection>) => setDraft({ ...draft, ...patch });
  const pickedCategories = categories.filter((c) => draft.categories.includes(c.id));
  const pickedProducts = draft.products.flatMap((id) => {
    const product = products.find((candidate) => candidate.id === id);
    return product ? [product] : [];
  });
  return (
    <div className="stack row-editor">
      {section.id !== "hero" && (
        <div className="pair">
          <label>
            {t("Heading in English")}
            <input
              dir="ltr"
              maxLength={60}
              value={draft.title.en}
              onChange={(e) => set({ title: { ...draft.title, en: e.target.value } })}
            />
          </label>
          <label>
            {t("Heading in Arabic")}
            <input
              dir="rtl"
              lang="ar"
              maxLength={60}
              value={draft.title.ar}
              onChange={(e) => set({ title: { ...draft.title, ar: e.target.value } })}
            />
          </label>
        </div>
      )}
      <small>
        {t(
          "Leave a heading empty to keep the store's own wording. The heading is the row's title on the home page.",
        )}
      </small>
      <label>
        {t(section.id === "hero" ? "Slides shown" : "Items shown")}
        <input
          type="number"
          min={1}
          max={24}
          value={draft.limit}
          onChange={(e) => set({ limit: Math.max(1, Math.min(24, Number(e.target.value) || 1)) })}
        />
      </label>
      {section.id === "categories" && (
        <div className="stack">
          <strong>{t("Categories on this row")}</strong>
          <small>
            {t("Leave empty to show every listed category.")}
          </small>
          <div className="picker-list">
            {categories.map((category) => {
              const on = draft.categories.includes(category.id);
              return (
                <label className="inline picker-row" key={category.id}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      set({
                        categories: on
                          ? draft.categories.filter((id) => id !== category.id)
                          : categories
                              .filter(
                                (candidate) =>
                                  draft.categories.includes(candidate.id) ||
                                  candidate.id === category.id,
                              )
                              .map((candidate) => candidate.id),
                      })
                    }
                  />
                  <bdi>{label(category)}</bdi>
                  {!category.listed && <small>{t("Hidden in navigation")}</small>}
                </label>
              );
            })}
          </div>
          <small className="muted">
            {number(pickedCategories.length)} {t("selected")}
          </small>
        </div>
      )}
      {section.id === "bestSellers" && (
        <ProductPicker
          products={products}
          picked={draft.products}
          choose={(ids) => set({ products: ids })}
          pickedRows={pickedProducts}
        />
      )}
      <div className="between">
        <button className="text-link" onClick={close} type="button">
          {t("Close")}
        </button>
        <button
          className="primary"
          disabled={!dirty}
          onClick={() => {
            if (
              send(
                { type: "homeSection", role: "admin", section: draft },
                "Row saved",
              )
            )
              close();
          }}
        >
          {t("Save row")}
        </button>
      </div>
    </div>
  );
}

function ProductPicker({
  products,
  picked,
  pickedRows,
  choose,
}: {
  products: Pick<Product, "id" | "name" | "ar" | "status">[];
  picked: string[];
  pickedRows: Pick<Product, "id" | "name" | "ar" | "status">[];
  choose: (ids: string[]) => void;
}) {
  const { t, label, number } = useLocale();
  const [query, search] = useState("");
  const term = query.trim().toLowerCase();
  const matches = term
    ? products
        .filter(
          (product) =>
            product.id.toLowerCase().includes(term) ||
            product.name.toLowerCase().includes(term) ||
            (product.ar ?? "").includes(query.trim()),
        )
        .slice(0, 30)
    : [];
  return (
    <div className="stack">
      <strong>{t("Products on this row")}</strong>
      <small>{t("Leave empty to rank by sales.")}</small>
      {pickedRows.length > 0 && (
        <div className="inline picked">
          {pickedRows.map((product) => (
            <span className="pill" key={product.id}>
              <bdi>{label(product)}</bdi>
              <button
                aria-label={t("Remove") + " " + product.name}
                onClick={() => choose(picked.filter((id) => id !== product.id))}
              >
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      <label className="inline">
        <Search size={18} />
        <input
          type="search"
          aria-label={t("Search products")}
          placeholder={t("Search products")}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {term && (
        <div className="picker-list">
          {matches.length === 0 && <small>{t("No products match your search.")}</small>}
          {matches.map((product) => {
            const on = picked.includes(product.id);
            return (
              <label className="inline picker-row" key={product.id}>
                <input
                  type="checkbox"
                  checked={on}
                  disabled={!on && picked.length >= 24}
                  onChange={() =>
                    choose(on ? picked.filter((id) => id !== product.id) : [...picked, product.id])
                  }
                />
                <bdi>{label(product)}</bdi>
                <small>
                  <bdi>{product.id}</bdi> · {t(product.status)}
                </small>
              </label>
            );
          })}
        </div>
      )}
      <small className="muted">
        {number(picked.length)} {t("selected")}
      </small>
    </div>
  );
}
