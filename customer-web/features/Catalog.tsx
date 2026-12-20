import { useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  ShoppingCart,
} from "lucide-react";
import { bannerArt } from "../../core/domain/content";
import type { Product } from "../../core/domain/shop";

import {
  defaults,
  lineKey,
  optionsFor,
  cartCount,
  validOptions,
} from "../../core/domain/options";
import { Photo } from "../../core/ui/components";
import { useLocale } from "../../core/ui/locale";
import { useShop } from "../../core/ui/ShopProvider";

export const collections = [
  "Home",
  "Shop all",
  "Best sellers",
  "New arrivals",
  "Packages",
  "Offers",
] as const;
export type Page =
  | (typeof collections)[number]
  | "Wishlist"
  | "Search results"
  | Product["category"];
export type Browse = (page: Page) => void;
export function Hero({ browse }: { browse: Browse }) {
  const { shop } = useShop();
  const { t, rtl } = useLocale();
  const [chosen, set] = useState(() =>
    new URLSearchParams(location.search).get("banner"),
  );
  const banners = shop.banners.filter((b) => b.visible);
  if (!banners.length) return null;
  const index = Math.max(
    0,
    banners.findIndex((b) => b.id === chosen),
  );
  const { id: image, target: page, image: custom } = banners[index];
  const language = rtl ? "ar" : "en";
  const { title, intro, body } = shop.pages[image][language];
  return (
    <section
      className={"hero " + image + "-slide"}
      aria-label={t("Featured collections")}
    >
      <img
        className={custom ? "backdrop custom-banner" : "backdrop"}
        src={custom ?? bannerArt(image)}
        alt=""
      />
      <div key={index} className="hero-copy" aria-live="polite">
        <h1>
          {title}
          <br />
          {intro}
        </h1>
        <p>{body}</p>
        <button className="primary" onClick={() => browse(page)}>
          {t("Shop now")}
          <ArrowRight className="direction" size={19} />
        </button>
      </div>
      {banners.length > 1 && (
        <>
          <div className="dots">
            {banners.map(({ id }, i) => (
              <button
                key={id}
                aria-label={shop.pages[id][language].title}
                aria-pressed={i === index}
                onClick={() => set(id)}
              />
            ))}
          </div>
          <div className="arrows inline">
            <button
              className="icon"
              aria-label={t("Previous slide")}
              onClick={() =>
                set(banners[(index + banners.length - 1) % banners.length].id)
              }
            >
              <ChevronLeft className="direction" size={21} />
            </button>
            <button
              className="icon"
              aria-label={t("Next slide")}
              onClick={() => set(banners[(index + 1) % banners.length].id)}
            >
              <ChevronRight className="direction" size={21} />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export function Categories({ browse }: { browse: Browse }) {
  const { label } = useLocale();
  const { shop } = useShop();
  return (
    <div className="categories">
      {shop.categories
        .filter((c) => c.listed)
        .map((c) => (
          <button key={c.id} onClick={() => browse(c.id)}>
            <Photo image={c.image} />
            <bdi>{label(c)}</bdi>
          </button>
        ))}
    </div>
  );
}
function ProductActions({
  product: p,
  open,
}: {
  product: Product;
  open: () => void;
}) {
  const { t } = useLocale();
  const { shop, send } = useShop();
  const count = cartCount(shop.cart, p.id);
  const single = shop.cart.find(
    (item) =>
      item.id === p.id &&
      !item.packSize &&
      lineKey(p.id, item.options ?? defaults(p)) === lineKey(p.id, defaults(p)),
  );
  const reviewCart =
    count >= p.stock ||
    shop.cart.some(
      (line) =>
        line.id === p.id &&
        ((line.options && !validOptions(p, line.options)) ||
          (line.packSize && p.pack?.size !== line.packSize)),
    );
  return (
    <button
      disabled={!p.stock}
      className="primary add"
      onClick={() => {
        if (reviewCart) {
          open();
          return;
        }
        send(
          { type: "quantity", id: p.id, value: (single?.quantity ?? 0) + 1 },
          "Added to cart",
        );
      }}
    >
      <ShoppingCart size={17} />
      {t(!p.stock ? "Out of stock" : reviewCart ? "View cart" : "Add to cart")}
    </button>
  );
}
export function Favorite({ product: p }: { product: Product }) {
  const { shop, send } = useShop();
  const { t, label } = useLocale();
  const saved = shop.saved.includes(p.id);
  return (
    <button
      aria-label={t("Wishlist") + " " + label(p)}
      aria-pressed={saved}
      className="icon favorite"
      onClick={() => send({ type: "favorite", id: p.id })}
    >
      <Heart size={20} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
export function Price({ product: p }: { product: Product }) {
  const { money } = useLocale();
  return (
    <div className="price">
      <strong>
        <bdi>{money(p.price)}</bdi>
      </strong>
      {p.original && (
        <del>
          <bdi>{money(p.original)}</bdi>
        </del>
      )}
    </div>
  );
}
export function OfferBadge({ product }: { product: Product }) {
  if (!product.original) return null;
  return (
    <span className="sale">
      <bdi dir="ltr">
        −{Math.round((1 - product.price / product.original) * 100)}%
      </bdi>
    </span>
  );
}
export function Grid({
  packages = false,
  offers = false,
  products,
  detail,
  cart,
}: {
  packages?: boolean;
  offers?: boolean;
  products: Product[];
  detail: (id: string) => void;
  cart: () => void;
}) {
  const { t, label, money } = useLocale();
  return (
    <div className="grid">
      {products.map((p) => {
        const packed =
          p.pack && (packages || (offers && !p.original && p.pack.original))
            ? p.pack
            : undefined;
        const listing = packed
          ? { ...p, price: packed.price, original: packed.original }
          : p;
        const path = p.id + (packed ? "/pack" : "");
        const unavailable = packed && p.stock < packed.size;
        return (
          <article key={p.id} className="product">
            <a
              href={"/#/product/" + path}
              className="product-main"
              aria-label={p.brand + " " + label(p)}
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.altKey ||
                  event.shiftKey ||
                  event.button !== 0
                )
                  return;
                event.preventDefault();
                detail(path);
              }}
            >
              <span className="picture">
                <Photo image={p.image} />
              </span>
              <small>
                <bdi>{p.brand}</bdi>
              </small>
              <span className="product-name">
                <bdi>{label(p)}</bdi>
              </span>
            </a>
            <OfferBadge product={listing} />
            <Favorite product={p} />
            {p.pack && (
              <div className="package-note">
                <span>
                  {t("Pack of")} {p.pack.size}
                </span>
                {packed ? (
                  <small>
                    {t("Single unit")} · <bdi>{money(p.price)}</bdi>
                  </small>
                ) : (
                  <small>
                    <bdi>{money(p.pack.price)}</bdi>{" "}
                    {p.pack.original && (
                      <del>
                        <bdi>{money(p.pack.original)}</bdi>
                      </del>
                    )}
                  </small>
                )}
              </div>
            )}
            <Price product={listing} />
            {(optionsFor(p).length || p.pack) && p.stock ? (
              <button
                className="primary add"
                onClick={() => detail(unavailable ? p.id : path)}
              >
                {t(
                  unavailable
                    ? "View single unit"
                    : packed
                      ? "Choose package"
                      : "Choose options",
                )}
              </button>
            ) : (
              <ProductActions product={p} open={cart} />
            )}
          </article>
        );
      })}
      {!products.length && (
        <p className="muted empty">{t("No products found.")}</p>
      )}
    </div>
  );
}
