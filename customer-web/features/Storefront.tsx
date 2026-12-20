import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  Heart,
  LayoutGrid,
  Search,
  ShoppingCart,
  Tag,
  Truck,
  UserRound,
} from "lucide-react";
import { configuredName, defaults } from "../../core/domain/options";
import type { Shop } from "../../core/domain/shop";
import { Orders, OrderDetails } from "../../core/ui/Orders";
import { Apps, Dialog, Language, Logo } from "../../core/ui/components";
import { useLocale } from "../../core/ui/locale";
import { useShop } from "../../core/ui/ShopProvider";
import { Cart } from "./Cart";
import { Categories, collections, Grid, Hero, type Page } from "./Catalog";

import { Appearance } from "../../core/ui/Appearance";
import { PageArticle } from "../../core/ui/PageArticle";
import { pageNames, pageIds, type PageId } from "../../core/domain/content";
import { ProductDetails } from "./ProductDetails";
const productId = () =>
  location.hash.startsWith("#/product/")
    ? location.hash.slice(10).split("/")[0]
    : null;
type Panel = "All categories" | "Cart" | "Account";
type Route =
  Page | PageId | "cart" | "checkout" | "orders" | `orders/${string}`;
function isOrder(page: Route): page is `orders/${string}` {
  return page.startsWith("orders/");
}
function readPage(categories: Shop["categories"]): Route {
  const hash = window.location.hash.slice(1);
  if (hash === "/cart" || hash === "/checkout" || hash === "/orders")
    return hash.slice(1) as Route;
  if (/^\/orders\/\d+$/.test(hash)) return hash.slice(1) as Route;
  const info = pageIds.find((id) => hash === "/" + id);
  if (info) return info;
  if (hash === "search" && history.state?.query) return "Search results";
  return (
    [...collections, ...categories.map((c) => c.id), "Wishlist" as const].find(
      (p) => encodeURIComponent(p) === hash,
    ) ?? "Home"
  );
}
export function Storefront() {
  const { shop, clear } = useShop();
  const { t, label, rtl } = useLocale();
  const [page, changePage] = useState<Route>(() => readPage(shop.categories));
  const [query, search] = useState<string>(() =>
    page === "Search results" ? (history.state?.query ?? "") : "",
  );
  const [sort, sortBy] = useState("Featured");
  const [panel, show] = useState<Panel | null>(null);
  const [id, select] = useState(productId);
  const active = shop.products.find(
    (p) => p.id === id && p.status === "Published",
  );
  const info = page === "about" || page === "privacy" ? page : null;
  const order = isOrder(page)
    ? shop.orders.find((o) => o.id === page.slice(7))
    : undefined;
  const [placed, setPlaced] = useState("");
  const flowTitle =
    page === "cart"
      ? "Shopping cart"
      : page === "checkout"
        ? "Checkout"
        : page === "orders"
          ? "My orders"
          : isOrder(page)
            ? "Order details"
            : "";
  const [orderQuery, filterOrders] = useState("");
  const [historyFilter, filterBy] = useState("All");
  const visibleOrders = shop.orders.filter(
    (o) =>
      (historyFilter === "All" ||
        (historyFilter === "Delivered"
          ? o.stage === "Delivered"
          : o.stage !== "Delivered")) &&
      [o.id, ...o.items.flatMap((i) => [i.id, i.name, i.ar])]
        .join(" ")
        .toLowerCase()
        .includes(orderQuery.trim().replace(/^#/, "").toLowerCase()),
  );
  const language = rtl ? "ar" : "en";
  const copy = info ? shop.pages[info][language] : null;
  useEffect(() => {
    document.title = flowTitle
      ? t(flowTitle) + " | Kelancare"
      : copy
        ? copy.title + " | Kelancare"
        : id !== null
          ? (active
              ? configuredName(label(active), defaults(active))
              : t("Product unavailable")) + " | Kelancare"
          : rtl
            ? "كيلان كير | مستلزمات الأسنان"
            : "Kelancare | Dental supplies";
  }, [id, active, rtl, label, t, copy, flowTitle]);
  const close = () => {
    show(null);
    clear();
  };
  function browse(next: Route, replace = false) {
    setPlaced("");
    close();
    select(null);
    changePage(next);
    search("");
    sortBy("Featured");
    const path =
      next === "Home"
        ? "/"
        : next === "about" ||
            next === "privacy" ||
            next === "cart" ||
            next === "checkout" ||
            next === "orders" ||
            isOrder(next)
          ? "/#/" + next
          : "/#" + encodeURIComponent(next);
    if (path !== location.pathname + location.hash)
      if (replace) history.replaceState(null, "", path);
      else history.pushState(null, "", path);
    window.scrollTo(0, 0);
  }
  function detail(next: string) {
    close();
    search("");
    changePage("Shop all");
    select(next.split("/")[0]);
    history.pushState(null, "", "/#/product/" + next);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const pop = () => {
      setPlaced("");
      select(productId());
      const next = readPage(shop.categories);
      changePage(next);
      search(next === "Search results" ? history.state.query : "");
      sortBy("Featured");
      show(null);
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [shop.categories]);
  const category = shop.categories.find((c) => c.id === page);
  useEffect(() => {
    if (page.startsWith("cat-") && !category) {
      history.replaceState(null, "", "/");
      changePage("Home");
      sortBy("Featured");
      search("");
    }
  }, [page, category]);
  const hasCategories = shop.categories.some((c) => c.listed);
  const home = page === "Home";
  let products = shop.products.filter(
    (p) =>
      p.status === "Published" &&
      (page === "Wishlist"
        ? shop.saved.includes(p.id)
        : page === "Packages"
          ? !!p.pack
          : page === "Offers"
            ? !!p.original || !!p.pack?.original
            : page === "Search results"
              ? [
                  p.name,
                  p.ar,
                  p.brand,
                  ...shop.categories
                    .filter((c) => c.id === p.category)
                    .flatMap((c) => [c.name, c.ar]),
                  p.id,
                ]
                  .join(" ")
                  .toLowerCase()
                  .includes(query.trim().toLowerCase())
              : category
                ? p.category === page
                : true),
  );
  if (page === "New arrivals") products = products.slice(0, 8);
  const priceOf = (p: Shop["products"][number]) =>
    p.pack && (page === "Packages" || (page === "Offers" && !p.original))
      ? p.pack.price
      : p.price;
  if (sort === "Price low to high")
    products.sort((a, b) => priceOf(a) - priceOf(b));
  else if (sort === "Price high to low")
    products.sort((a, b) => priceOf(b) - priceOf(a));
  else if (home || page === "Best sellers")
    products.sort((a, b) => b.sales - a.sales);
  if (home) products = products.slice(0, 8);
  const cart = () => show("Cart");
  const orders = () => browse("orders");
  const count = shop.cart.reduce((n, i) => n + i.quantity, 0);
  const more = (next: Page) => (
    <button className="text-link" onClick={() => browse(next)}>
      {t("View all")}
      <ArrowRight className="direction" size={17} />
    </button>
  );
  return (
    <>
      <header>
        <div className="wrap topbar">
          <Logo />
          <form
            role="search"
            className="search"
            onSubmit={(e) => {
              e.preventDefault();
              if (!query.trim()) browse("Shop all");
              else {
                history.pushState({ query }, "", "/#search");
                select(null);
                changePage("Search results");
                sortBy("Featured");
              }
            }}
          >
            <input
              type="search"
              aria-label={t("Search products")}
              placeholder={t("Search products, brands and more...")}
              value={query}
              onChange={(e) => {
                search(e.target.value);
                if (id === null && page === "Search results" && !e.target.value)
                  browse("Shop all");
              }}
            />
            <button aria-label={t("Search")}>
              <Search size={21} />
            </button>
          </form>
          <div className="shortcuts">
            <Appearance />
            <button aria-label={t("Account")} onClick={() => show("Account")}>
              <UserRound />
              <span>{t("Account")}</span>
            </button>
            <button
              aria-label={t("Wishlist")}
              onClick={() => browse("Wishlist")}
            >
              <Heart />
              <span>{t("Wishlist")}</span>
            </button>
            <button
              aria-label={t("Cart") + " " + count}
              onClick={() => browse("cart")}
            >
              <i>
                <ShoppingCart />
                {count > 0 && <b>{count}</b>}
              </i>
              <span>{t("Cart")}</span>
            </button>
          </div>
        </div>
        <div className="nav-border">
          <nav className="wrap">
            {hasCategories && (
              <button
                className="all inline"
                onClick={() => show("All categories")}
              >
                <LayoutGrid size={19} />
                {t("All categories")}
                <ChevronDown size={16} />
              </button>
            )}
            <div className="navigation">
              <a className="text-link" href="#/market">
                {t("Marketplace preview")}
              </a>
              {collections.map((c) => (
                <button
                  aria-current={id === null && page === c ? "page" : undefined}
                  className={c === "Offers" ? "offer inline" : ""}
                  onClick={() => browse(c)}
                  key={c}
                >
                  {c === "Offers" && <Tag size={17} />}
                  {t(c)}
                </button>
              ))}
            </div>
            <button className="track inline" onClick={orders}>
              <Truck size={20} />
              {t("Track order")}
            </button>
            <Language />
          </nav>
        </div>
      </header>
      <main key={id ?? page} className="wrap shop">
        {page === "cart" || page === "checkout" ? (
          <Cart
            mode={page}
            go={browse}
            close={() => browse("Shop all")}
            placed={(id) => {
              browse(`orders/${id}`, true);
              setPlaced(id);
            }}
          />
        ) : page === "orders" ? (
          <div className="shopping-flow stack">
            <h1>{t("My orders")}</h1>
            <div className="between history-tools">
              <div className="inline">
                {["All", "In progress", "Delivered"].map((stage) => (
                  <button
                    className="secondary"
                    key={stage}
                    aria-pressed={historyFilter === stage}
                    onClick={() => filterBy(stage)}
                  >
                    {t(stage)}
                  </button>
                ))}
              </div>
              <input
                type="search"
                aria-label={t("Search orders")}
                placeholder={t("Search orders")}
                value={orderQuery}
                onChange={(e) => filterOrders(e.target.value)}
              />
            </div>
            {visibleOrders.length ? (
              <Orders
                orders={visibleOrders}
                open={(id) => browse(`orders/${id}`)}
              />
            ) : (
              <p className="purchase-panel muted">{t("No matching orders.")}</p>
            )}
          </div>
        ) : isOrder(page) ? (
          <div className="shopping-flow stack">
            <button className="text-link" onClick={orders}>
              {t("My orders")}
            </button>
            {order ? (
              <>
                {placed === order.id && (
                  <div className="inline receipt-success" role="status">
                    <CheckCircle2 />
                    {t("Order placed")} #{order.id}
                  </div>
                )}
                <h1>
                  {t("Order")} #{order.id}
                </h1>
                <OrderDetails order={order} />
                <button
                  className="text-link"
                  onClick={() => browse("Shop all")}
                >
                  {t("Continue shopping")}
                </button>
              </>
            ) : (
              <h1>{t("Order unavailable")}</h1>
            )}
          </div>
        ) : info && copy ? (
          <div className="store-info">
            <button className="text-link" onClick={() => browse("Home")}>
              {t("Home")}
            </button>
            <PageArticle page={info} copy={copy} language={language} />
            <button className="primary" onClick={() => browse("Shop all")}>
              {t("Shop all")}
              <ArrowRight size={17} className="direction" />
            </button>
          </div>
        ) : id !== null ? (
          <ProductDetails
            key={location.hash}
            product={active}
            browse={browse}
            detail={detail}
            cart={cart}
          />
        ) : (
          <>
            {home && (
              <>
                <Hero browse={browse} />
                {hasCategories && (
                  <section>
                    <div className="between heading">
                      <h2>{t("Shop by category")}</h2>
                      {more("Shop all")}
                    </div>
                    <Categories browse={browse} />
                  </section>
                )}
              </>
            )}
            <section>
              {home ? (
                <div className="between heading">
                  <h2>{t("Best sellers")}</h2>
                  {more("Best sellers")}
                </div>
              ) : (
                <>
                  <button className="text-link" onClick={() => browse("Home")}>
                    {t("Home")}
                  </button>
                  <div className="between heading catalog-heading">
                    <h1>
                      {category ? label(category) : t(page)}{" "}
                      <small>({products.length})</small>
                    </h1>
                    <select
                      aria-label={t("Sort by")}
                      value={sort}
                      onChange={(e) => sortBy(e.target.value)}
                    >
                      {[
                        "Featured",
                        "Price low to high",
                        "Price high to low",
                      ].map((s) => (
                        <option key={s} value={s}>
                          {t(s)}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
              <Grid
                packages={page === "Packages"}
                offers={page === "Offers"}
                products={products}
                cart={cart}
                detail={detail}
              />
              {!products.length && (
                <button className="primary" onClick={() => browse("Shop all")}>
                  {t("Shop all")}
                </button>
              )}
            </section>
          </>
        )}
      </main>
      <footer className="wrap between">
        <Logo />
        <div className="apps">
          {pageIds.map((key) => (
            <a
              key={key}
              href={"/#/" + key}
              aria-current={key === info ? "page" : undefined}
              onClick={(e) => {
                if (
                  e.button ||
                  e.metaKey ||
                  e.ctrlKey ||
                  e.shiftKey ||
                  e.altKey
                )
                  return;
                e.preventDefault();
                browse(key);
              }}
            >
              {t(pageNames[key])}
            </a>
          ))}
        </div>
        <Apps />
      </footer>
      {panel && (
        <Dialog key={panel} title={t(panel)} close={close}>
          {panel === "All categories" && <Categories browse={browse} />}
          {panel === "Account" && (
            <>
              <h3>{t("Dr. Sara Ahmed")}</h3>
              <button className="secondary" onClick={orders}>
                {t("My orders")}
              </button>
              <Apps />
            </>
          )}
          {panel === "Cart" && (
            <Cart mode="quick" close={close} go={browse} placed={() => {}} />
          )}
        </Dialog>
      )}
    </>
  );
}
