import { useEffect, useState } from "react";
import {
  ArrowRight,
  Heart,
  Repeat2,
  Search,
  ShoppingCart,
  Star,
  Truck,
} from "lucide-react";
import {
  catalog,
  defaultChoice,
  keyOf,
  parseChoice,
  quote,
  suppliers,
  toggle,
  type Item,
  type Choice,
} from "../../data/model/responses/market_preview";
import {
  MarketBar,
  market,
  useMarket,
  choiceLink,
  Selector,
  Variant,
  Badge,
  useChoice,
} from "../widgets/market";
import { Photo } from "../../../../core/ui";
import { Dialog } from "../../../../shared/presentation/widgets/AppDialog";
import { useLocale } from "../../../../core/i18n/index";
import { Basket, History, AddLine } from "../sections/MarketPurchasesSection";
import { BuyerTools } from "../sections/BuyerToolsSection";
import "../styles/market-store.css";

const links = [
  ["home", "Home"],
  ["shop", "Shop"],
  ["suppliers", "Suppliers"],
  ["again", "Buy Again"],
  ["compare", "Compare"],
  ["orders", "My purchases"],
  ["saved", "Saved items"],
  ["clinic", "My clinic"],
  ["kits", "Procedure kits"],
  ["student", "Student corner"],
  ["learn", "Learning center"],
  ["account", "Account"],
];
export function MarketStoreView() {
  const { page, param, data } = useMarket();
  const { t } = useLocale();
  const [query, search] = useState("");
  return (
    <>
      <MarketBar>
        <form
          className="mk-search inline"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            location.hash = market + "/shop";
          }}
        >
          <input
            aria-label={t("Search products")}
            placeholder={t("Product, supplier, SKU or barcode")}
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <button className="icon" aria-label={t("Search")}>
            <Search />
          </button>
        </form>
        <a className="inline" href={market + "/cart"}>
          <ShoppingCart size={21} />
          {t("Cart")}{" "}
          <strong>{data.cart.reduce((n, l) => n + l.quantity, 0)}</strong>
        </a>
      </MarketBar>
      <div className="mk-store-nav">
        <div role="navigation" className="mk-width">
          {links.map(([id, name]) => (
            <a
              key={id}
              aria-current={id === page ? "page" : undefined}
              href={market + "/" + id}
            >
              {t(name)}
            </a>
          ))}
        </div>
      </div>
      <main
        id="preview-main"
        tabIndex={-1}
        key={page + param}
        className="mk-width mk-store stack"
      >
        {page === "item" ? (
          <Product />
        ) : page === "suppliers" ? (
          <Stores />
        ) : page === "cart" ? (
          <Basket />
        ) : page === "orders" || page === "again" ? (
          <History />
        ) : page === "shop" ? (
          <Catalog query={query} />
        ) : page === "home" ? (
          <Home />
        ) : (
          <BuyerTools />
        )}
      </main>
    </>
  );
}
function Home() {
  const { data } = useMarket();
  const { t, money } = useLocale();
  const pick = defaultChoice();
  return (
    <>
      <div className="mk-hero">
        <div className="stack">
          <span className="inline">
            <Truck size={18} />
            {t("Delivering to Cairo")}
          </span>
          <h1>{t("Find your shade. Compare suppliers.")}</h1>
          <p>3M Filtek Z250 · A2 · {t("Syringe")}</p>
          <a className="primary" href={choiceLink(pick)}>
            {t("Compare 3 offers")}{" "}
            <ArrowRight className="direction" size={18} />
          </a>
        </div>
        <div className="mk-hero-photo">
          <Photo image={0} sheet="studio" />
        </div>
        <div className="mk-receipt">
          <strong>{t("Delivered price")}</strong>
          {suppliers.map((s, seller) => (
            <a
              key={s.name}
              className="between"
              href={choiceLink({ ...pick, seller })}
            >
              {s.name}
              <bdi>
                {quote(data, { ...pick, seller }).stock
                  ? money(quote(data, { ...pick, seller }).total)
                  : t("Out of stock")}
              </bdi>
            </a>
          ))}
        </div>
      </div>
      <div className="between">
        <h2>{t("Frequently purchased")}</h2>
        <a href={market + "/again"} className="text-link">
          <Repeat2 size={18} />
          {t("Buy Again")}
        </a>
      </div>
      <Cards items={catalog.slice(0, 4)} />
      <div className="between">
        <h2>{t("Pack offers")}</h2>
        <a className="text-link" href={market + "/shop"}>
          {t("Shop all")}
        </a>
      </div>
      <Cards items={catalog.slice(2)} pack />
      {!!data.recent.length && (
        <>
          <h2>{t("Recently viewed")}</h2>
          <Cards items={data.recent.map((id) => catalog[id])} />
        </>
      )}
    </>
  );
}
function Cards({
  items,
  seller,
  exact,
  pack = false,
}: {
  items: Item[];
  exact?: Choice;
  seller?: number;
  pack?: boolean;
}) {
  const { data } = useMarket();
  const { t, money } = useLocale();
  if (!items.length) return <p role="status">{t("No products found.")}</p>;
  return (
    <div className="mk-cards">
      {items.map((p) => {
        const options = exact
          ? [exact]
          : suppliers
              .map((_, i) => ({ ...defaultChoice(p.id, i), pack }))
              .filter((c) => seller === undefined || c.seller === seller)
              .sort((a, b) => quote(data, a).total - quote(data, b).total);
        const available = options.filter((c) => quote(data, c).stock);
        const c = available[0] ?? options[0];
        return (
          <a className="mk-card" key={p.id} href={choiceLink(c)}>
            <div className="mk-image">
              <Photo image={p.image} />
            </div>
            <div className="stack">
              <small>
                {p.brand} · {t(p.category)}
              </small>
              <h3>{t(p.name)}</h3>
              <small>
                <Variant choice={c} />
              </small>
              <strong>
                {available.length
                  ? money(quote(data, c).total)
                  : t("Out of stock")}
              </strong>
              <span className="text-link">
                {t("Delivered price")} ·{" "}
                {exact
                  ? suppliers[exact.seller].name
                  : seller === undefined
                    ? available.length + " " + t("offers")
                    : suppliers[seller].name}
              </span>
            </div>
          </a>
        );
      })}
    </div>
  );
}
function Catalog({ query }: { query: string }) {
  const { data } = useMarket();
  const { t } = useLocale();
  const [category, filter] = useState("");
  const [seller, set] = useState("");
  const [brand, choose] = useState("");
  const [sort, order] = useState(false);
  const q = query.trim().toLowerCase();
  const generated = parseChoice(q.split("-").slice(-5).join("-"));
  const exact = q
    ? [generated, ...Object.keys(data.offers).map(parseChoice)].find(
        (c) =>
          c &&
          (!seller || c.seller === +seller) &&
          quote(data, c).sku.toLowerCase() === q,
      )
    : undefined;
  const requested = suppliers.findIndex((s) => s.name.toLowerCase() === q);
  const source = seller ? +seller : requested >= 0 ? requested : undefined;
  const matches = catalog.filter(
    (p) =>
      (!category || p.category === category) &&
      (!brand || brand === p.brand) &&
      (exact
        ? p.id === exact.product
        : [
            p.ref,
            p.name,
            t(p.name),
            p.gtin,
            p.brand,
            t(p.category),
            ...suppliers.flatMap((s, i) =>
              seller && +seller !== i
                ? []
                : [s.name, quote(data, defaultChoice(p.id, i)).sku],
            ),
          ]
            .join(" ")
            .toLowerCase()
            .includes(q)),
  );
  const price = (id: number) =>
    Math.min(
      ...suppliers.map((_, i) => {
        const o = quote(data, defaultChoice(id, i));
        return (source === undefined || source === i) && o.stock
          ? o.total
          : Infinity;
      }),
    );
  if (sort) matches.sort((a, b) => price(a.id) - price(b.id));
  return (
    <>
      <h1>{t("Quick order")}</h1>
      <div className="mk-actions">
        {(["category", "brand"] as const).map((field) => (
          <select
            key={field}
            aria-label={t(field === "brand" ? "Brand" : "Category")}
            onChange={(e) =>
              (field === "brand" ? choose : filter)(e.target.value)
            }
          >
            <option value="">
              {t(field === "brand" ? "All brands" : "All categories")}
            </option>
            {[...new Set(catalog.map((p) => p[field]))].map((v) => (
              <option key={v} value={v}>
                {t(v)}
              </option>
            ))}
          </select>
        ))}
        <select
          aria-label={t("Supplier")}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">{t("Suppliers")}</option>
          {suppliers.map((s, i) => (
            <option key={i} value={i}>
              {s.name}
            </option>
          ))}
        </select>
        <button
          className="secondary"
          aria-pressed={sort}
          onClick={() => order(!sort)}
        >
          {t("Lowest delivered price")}
        </button>
      </div>
      <Cards items={matches} seller={source} exact={exact} />
    </>
  );
}
function Stores() {
  const { data, param, update } = useMarket();
  const { t, money } = useLocale();
  const seller = param !== "" && suppliers[+param] ? +param : undefined;
  return (
    <>
      <h1>{t("Suppliers")}</h1>
      {suppliers.map((s, i) => {
        if (seller !== undefined && seller !== i) return null;
        const profile = data.profiles[i];
        return (
          <div className={"mk-panel stack mk-cover" + profile.cover} key={i}>
            <div className="between">
              <h2 className="inline">
                <span className="mk-monogram">{s.initials}</span>
                {s.name}
              </h2>
              <strong className="inline">
                <Star size={18} />
                {s.rating}
              </strong>
            </div>
            <p>{t(profile.description)}</p>
            <div className="mk-actions">
              <Truck size={18} />
              {t(profile.area)} · {money(profile.fee)} · {profile.days}{" "}
              {t("days")} · {t("Returns")} · {t(profile.policy)}
            </div>
            <div className="mk-actions">
              {seller === undefined && (
                <a className="primary" href={market + "/suppliers/" + i}>
                  {t("View store")}
                </a>
              )}
              <button
                className="secondary"
                aria-pressed={data.favorites.includes(i)}
                onClick={() =>
                  update((d) => {
                    d.favorites = toggle(d.favorites, i);
                  })
                }
              >
                <Heart size={16} />
                {t("Favorite supplier")}
              </button>
            </div>
          </div>
        );
      })}
      {seller !== undefined && <Cards items={catalog} seller={seller} />}
    </>
  );
}
function Product() {
  const { data, update } = useMarket();
  const { t, money } = useLocale();
  const [c, select] = useChoice();
  const product = c?.product;
  useEffect(() => {
    if (product !== undefined && data.recent[0] !== product)
      update((d) => {
        d.recent = [product, ...d.recent.filter((id) => id !== product)].slice(
          0,
          4,
        );
      });
  }, [product]);
  const [track, open] = useState(false);
  const [tab, switchTab] = useState(0);
  if (!c) return <p role="alert">{t("Product unavailable")}</p>;
  const p = catalog[c.product],
    key = keyOf(c);
  const saved = data.saved.some((v) => keyOf(v) === key);
  const offers = suppliers.map((s, i) => ({
    ...s,
    ...quote(data, { ...c, seller: i }),
    i,
  }));
  const lowest = Math.min(...offers.filter((o) => o.stock).map((o) => o.total));
  const tabs = ["Specifications", "Documents", "Reviews", "Questions"];
  return (
    <>
      <div className="mk-actions">
        <a className="text-link" href={market + "/shop"}>
          {t("Shop")}
        </a>{" "}
        / {t(p.category)} / {p.ref}
      </div>
      <div className="mk-product">
        <div className="mk-image">
          <Photo image={p.image} sheet="studio" />
        </div>
        <div className="stack">
          <h1>
            {p.brand} {t(p.name)}
          </h1>
          <p>
            {t(p.spec)} · GTIN <bdi>{p.gtin}</bdi>
          </p>
          <Selector choice={c} change={select} />
          <div className="mk-actions">
            <button
              className="secondary"
              aria-pressed={saved}
              onClick={() =>
                update((d) => {
                  d.saved = saved
                    ? d.saved.filter((v) => keyOf(v) !== key)
                    : [...d.saved, c];
                })
              }
            >
              <Heart size={16} />
              {t("Save")}
            </button>
            <a className="secondary" href={market + "/compare/" + key}>
              {t("Compare")}
            </a>
            <button className="secondary" onClick={() => open(true)}>
              {t("Track price")}
            </button>
            <button
              className="secondary"
              onClick={() =>
                update((d) => {
                  d.reminders[key] = "30";
                }, "Reminder scheduled")
              }
            >
              {t("Remind in 30 days")}
            </button>
          </div>
        </div>
      </div>
      <div className="between">
        <h2>{t("Compare 3 offers")}</h2>
        <Variant choice={c} />
      </div>
      <div className="mk-panel mk-offers">
        {offers.map((o) => (
          <div key={o.i} className="mk-offer" data-selected={c.seller === o.i}>
            <div>
              <a className="text-link" href={market + "/suppliers/" + o.i}>
                {o.name} ★ {o.rating}
              </a>
              <small>{o.sku}</small>
            </div>
            <div>
              <small>{t("Price")}</small>
              <bdi>{money(o.price)}</bdi>
            </div>
            <div>
              <small>{t("Delivery")}</small>
              <bdi>{money(o.fee)}</bdi>
            </div>
            <div>
              <small>{t("Delivered price")}</small>
              <strong>{money(o.total)}</strong>
              {o.stock > 0 && o.total === lowest && (
                <small className="mk-best">{t("Best total")}</small>
              )}
            </div>
            <div>
              <small>
                {o.days} {t("days")}
              </small>
              <Badge status={o.stock ? "In stock" : "Out of stock"} />
            </div>
            <div className="stack">
              <button
                aria-pressed={c.seller === o.i}
                className="text-link"
                onClick={() => select({ ...c, seller: o.i })}
              >
                {t(c.seller === o.i ? "Selected" : "Select offer")}
              </button>
              <AddLine choice={{ ...c, seller: o.i }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mk-panel stack">
        <div className="mk-actions">
          {tabs.map((v, i) => (
            <button
              className="secondary"
              key={i}
              aria-pressed={tab === i}
              onClick={() => switchTab(i)}
            >
              {t(v)}
            </button>
          ))}
        </div>
        <p>
          {
            [
              t(p.spec) +
                " · " +
                p.ref +
                " · " +
                t(p.option) +
                " " +
                t(p.values[c.value]),
              "IFU · " + p.ref + " · " + t("Sample device documentation"),
              "★ 4.8 · " + t("The packaging arrived sealed."),
              t("Can I return it? Check the selected supplier’s policy.") +
                " " +
                t(offers[c.seller].policy),
            ][tab]
          }
        </p>
      </div>
      {track && (
        <Dialog title={t("Track price")} close={() => open(false)}>
          <strong>
            {suppliers[c.seller].name} · <Variant choice={c} />
          </strong>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const amount = Math.round(
                Number(new FormData(e.currentTarget).get("price")) * 100,
              );
              if (
                update((d) => {
                  d.alerts[key] = amount;
                }, "Saved")
              )
                open(false);
            }}
          >
            <label className="stack">
              {t("Target price (EGP)")}
              <input
                name="price"
                type="number"
                min=".01"
                max="999999.99"
                step=".01"
                required
                defaultValue={
                  (data.alerts[key] ?? offers[c.seller].price) / 100
                }
              />
            </label>
            <button className="primary">{t("Save")}</button>
          </form>
        </Dialog>
      )}
    </>
  );
}
