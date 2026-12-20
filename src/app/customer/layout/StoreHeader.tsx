import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  ChevronDown,
  Heart,
  LayoutGrid,
  Search,
  ShoppingCart,
  Tag,
  Truck,
  UserRound,
} from "lucide-react";
import { useLocale } from "../../../core/i18n";
import { LanguageSwitch, Logo } from "../../../core/ui";
import { routeNames } from "../../../core/router/route_names";
import { AppearanceToggle } from "../../../shared/presentation/widgets/AppearanceToggle";
import { useShop } from "../../../shared/state/use_shop";
import { useUiStore } from "../../../shared/state/ui_store";
import { collections } from "../../../features/catalog/data/model/enums/collections";

export function StoreHeader() {
  const { t } = useLocale();
  const { shop } = useShop();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const open = useUiStore((state) => state.open);
  const onSearch = location.pathname === routeNames.customer.search;
  const [text, setText] = useState(() => (onSearch ? (params.get("q") ?? "") : ""));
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
          <button aria-label={t("Account")} onClick={() => open("account")}>
            <UserRound />
            <span>{t("Account")}</span>
          </button>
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
            aria-label={t("Cart") + " " + count}
            onClick={() => navigate(routeNames.customer.cart)}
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
            <button className="all inline" onClick={() => open("categories")}>
              <LayoutGrid size={19} />
              {t("All categories")}
              <ChevronDown size={16} />
            </button>
          )}
          <div className="navigation">
            <a className="text-link" href="#/market">
              {t("Marketplace preview")}
            </a>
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
