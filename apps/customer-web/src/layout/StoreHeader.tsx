import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  ChevronDown,
  GraduationCap,
  Heart,
  LayoutGrid,
  Search,
  ShoppingCart,
  Store,
  Tag,
  Truck,
  UserRound,
} from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { LanguageSwitch, Logo } from "@shop/core/ui";
import { routeNames } from "@shop/core/router/route_names";
import { AppearanceToggle } from "@shop/shared/presentation/widgets/AppearanceToggle";
import { useShop } from "@shop/shared/state/use_shop";
import { useUiStore } from "@shop/shared/state/ui_store";
import { useSession } from "@shop/shared/state/session";
import { collections } from "../features/catalog/data/model/enums/collections";

export function StoreHeader() {
  const { t, language, number, label } = useLocale();
  const { shop } = useShop();
  const session = useSession("customer");
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const open = useUiStore((state) => state.open);
  const onSearch = location.pathname === routeNames.customer.search;
  const [text, setText] = useState(() => (onSearch ? (params.get("q") ?? "") : ""));
  const nav = useRef<HTMLDivElement>(null);
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    const element = nav.current;
    if (!element) return;
    const measure = () =>
      setScrollable(element.scrollWidth > element.clientWidth + 1);
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener("resize", measure);
    /* A language switch or a webfont landing changes the children's widths
       without changing the nav's box, so neither observer above fires. */
    void document.fonts?.ready.then(measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [language]);
  useEffect(() => {
    if (onSearch) setText(params.get("q") ?? "");
  }, [onSearch, params]);
  const count = shop.cart.reduce((n, line) => n + line.quantity, 0);
  const hasCategories = shop.categories.some((category) => category.listed);
  const goSearch = (value: string, replace = false) =>
    value
      ? navigate(routeNames.customer.search + "?q=" + encodeURIComponent(value), {
          replace,
        })
      : navigate(routeNames.customer.collection("Shop all"));
  return (
    <header>
      <div className="wrap topbar">
        <Logo />
        <form
          role="search"
          className="search"
          onSubmit={(event) => {
            event.preventDefault();
            goSearch(text.trim());
          }}
        >
          <input
            type="search"
            aria-label={t("Search products")}
            placeholder={t("Search products, brands and more...")}
            value={text}
            onChange={(event) => {
              const value = event.target.value;
              setText(value);
              if (onSearch) goSearch(value.trim(), true);
            }}
          />
          <button aria-label={t("Search")}>
            <Search size={21} />
          </button>
        </form>
        <div className="shortcuts">
          <AppearanceToggle />
          {session ? (
            <button aria-label={t("Account")} onClick={() => open("account")}>
              <UserRound />
              <span>{label(session)}</span>
            </button>
          ) : (
            /* The guest's entry point: the same sign-in screen every other link opens, and
               `next` brings the person back to the page they were reading. */
            <button
              aria-label={t("Log in or sign up")}
              onClick={() =>
                navigate(
                  routeNames.customer.signIn +
                    "?next=" +
                    encodeURIComponent(location.pathname + location.search),
                )
              }
            >
              <UserRound />
              <span>{t("Log in or sign up")}</span>
            </button>
          )}
          <button
            aria-label={t("Wishlist")}
            onClick={() =>
              navigate(routeNames.customer.collection("Wishlist"))
            }
          >
            <Heart />
            <span>{t("Wishlist")}</span>
          </button>
          <button
            aria-label={t("Cart") + " " + number(count)}
            onClick={() => navigate(routeNames.customer.cart)}
          >
            <i>
              <ShoppingCart />
              {count > 0 && <b>{number(count)}</b>}
            </i>
            <span>{t("Cart")}</span>
          </button>
        </div>
      </div>
      <div className="nav-border">
        <nav className="wrap">
          {hasCategories && (
            <button className="all inline" onClick={() => open("categories")}>
              <LayoutGrid size={19} />
              {t("All categories")}
              <ChevronDown size={16} />
            </button>
          )}
          {/* Only the collection links scroll. The category control and the language
              switch keep their place, so a link never runs under them. */}
          <div
            className="navigation"
            ref={nav}
            data-scrollable={scrollable ? "true" : undefined}
          >
            <button
              className="inline"
              aria-current={
                location.pathname === routeNames.customer.kits ? "page" : undefined
              }
              onClick={() => navigate(routeNames.customer.kits)}
            >
              <GraduationCap size={17} />
              {t("Kits")}
            </button>
            <button
              className="inline"
              aria-current={
                location.pathname === routeNames.customer.suppliers
                  ? "page"
                  : undefined
              }
              onClick={() => navigate(routeNames.customer.suppliers)}
            >
              <Store size={17} />
              {t("Suppliers")}
            </button>
            {collections.map((collection) => (
              <button
                key={collection}
                className={collection === "Offers" ? "offer inline" : ""}
                aria-current={
                  location.pathname ===
                  routeNames.customer.collection(collection)
                    ? "page"
                    : undefined
                }
                onClick={() => navigate(routeNames.customer.collection(collection))}
              >
                {collection === "Offers" && <Tag size={17} />}
                {t(collection)}
              </button>
            ))}
          </div>
          <button
            className="track inline"
            onClick={() => navigate(routeNames.customer.orders)}
          >
            <Truck size={20} />
            {t("Track order")}
          </button>
          <LanguageSwitch />
        </nav>
      </div>
    </header>
  );
}
