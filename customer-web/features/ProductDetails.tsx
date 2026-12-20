import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  Minus,
  Plus,
  ShoppingCart,
  PackageOpen,
  Banknote,
  SlidersHorizontal,
} from "lucide-react";
import type { Product } from "../../core/domain/shop";
import {
  cartCount,
  configuredName,
  defaults,
  lineKey,
  optionsFor,
  validOptions,
  type Selection,
} from "../../core/domain/options";
import { useLocale } from "../../core/ui/locale";
import { useShop } from "../../core/ui/ShopProvider";
import { Grid, Price, type Browse } from "./Catalog";
import { ProductGallery } from "./ProductGallery";
import { productInfo } from "./productInfo";
import "./details.css";

const swatches: Record<string, string> = {
  A1: "#f1e5cc",
  A2: "#e9d5af",
  A3: "#dec395",
  "A3.5": "#cda575",
  A4: "#b99165",
  B1: "#fff3d4",
  B2: "#f7dfa4",
  D3: "#c8b79e",
  White: "#fff",
  Blue: "#86c7f8",
  Pink: "#f1acb6",
};
function Choices({
  p,
  selected,
  onChange,
}: {
  p: Product;
  selected: Selection;
  onChange: (s: Selection) => void;
}) {
  const { t } = useLocale();
  return optionsFor(p).map((group) => (
    <fieldset className="choice" key={group.name}>
      <legend>
        {t(group.name)} <span>{t(selected[group.name])}</span>
      </legend>
      <div
        className={
          group.name === "Shade" &&
          group.values.length <= 8 &&
          group.values.every((v) => v.length <= 4)
            ? "choice-list shades"
            : "choice-list"
        }
      >
        {group.values.map((value) => (
          <label key={value}>
            <input
              type="radio"
              name={group.name}
              value={value}
              checked={selected[group.name] === value}
              onChange={() => onChange({ ...selected, [group.name]: value })}
            />
            <span>
              {Object.hasOwn(swatches, value) && (
                <i style={{ backgroundColor: swatches[value] }} />
              )}
              <bdi>{t(value)}</bdi>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  ));
}
function Purchase({
  p,
  cart,
  pack,
  setPack,
}: {
  p: Product;
  cart: () => void;
  pack: Product["pack"];
  setPack: (size?: number) => void;
}) {
  const { shop, send } = useShop();
  const { t, label, money } = useLocale();
  const [selection, choose] = useState(() => defaults(p));
  const selected = validOptions(p, selection) ? selection : defaults(p);
  const [amount, setAmount] = useState(1);

  const units = pack?.size ?? 1;
  const price = pack?.price ?? p.price;
  const remaining = Math.max(0, p.stock - cartCount(shop.cart, p.id));
  const limit = Math.floor(remaining / units);
  const quantity = Math.min(amount, limit);
  const info = productInfo(p, selected);
  const add = () => {
    if (!limit) {
      cart();
      return;
    }
    const key = lineKey(p.id, selected, pack?.size);
    const existing = shop.cart.find(
      (line) =>
        line.id === p.id &&
        lineKey(line.id, line.options ?? defaults(p), line.packSize) === key,
    );
    if (
      send({
        type: "quantity",
        id: p.id,
        value: (existing?.quantity ?? 0) + quantity,
        options: selected,
        packSize: pack?.size,
      })
    ) {
      setAmount(1);
      cart();
    }
  };
  return (
    <>
      <section className="purchase" aria-label={t("Product details")}>
        <div className="purchase-meta inline">
          <strong>{p.brand}</strong>
          <span>
            {t("SKU")} <bdi>{p.id}</bdi>
          </span>
          <span className={p.stock ? "availability" : "sold-out"}>
            {p.stock ? (
              <>
                <i />
                {p.stock} {t("in stock")}
              </>
            ) : (
              t("Out of stock")
            )}
          </span>
        </div>
        <h1 tabIndex={-1}>{configuredName(label(p), selected)}</h1>
        {info.summary && <p className="muted">{t(info.summary)}</p>}
        <Price product={pack ? { ...p, price, original: pack.original } : p} />
        <div className="options">
          {p.pack && (
            <fieldset className="choice">
              <legend>{t("Purchase format")}</legend>
              <div className="choice-list pack-choice">
                {[undefined, p.pack].map((choice) => (
                  <label key={choice?.size ?? 1}>
                    <input
                      type="radio"
                      name="__package-format"
                      checked={choice === pack}
                      disabled={
                        !!choice && remaining < choice.size && choice !== pack
                      }
                      onChange={() => {
                        setPack(choice?.size);
                        setAmount(1);
                      }}
                    />
                    <span>
                      <strong>
                        {choice
                          ? t("Pack of") + " " + choice.size
                          : t("Single unit")}
                      </strong>
                      <bdi>{money(choice?.price ?? p.price)}</bdi>
                      {(choice ? choice.original : p.original) && (
                        <del>
                          <bdi>
                            {money((choice ? choice.original : p.original)!)}
                          </bdi>
                        </del>
                      )}
                      {choice && remaining < choice.size && (
                        <small>{t("Insufficient stock")}</small>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {pack && p.price * pack.size > pack.price && (
            <p className="pack-savings">
              {t("Save")} <bdi>{money(p.price * pack.size - pack.price)}</bdi>{" "}
              {t("compared with individual units")}
            </p>
          )}
          <Choices p={p} selected={selected} onChange={choose} />
          {selected.Shade && (
            <small>
              {t(
                "Screen colors are approximate. Check a physical shade guide.",
              )}
            </small>
          )}
        </div>
        <div className="buy">
          {quantity > 0 && (
            <div className="stepper inline">
              <button
                aria-label={t("Decrease quantity")}
                disabled={quantity <= 1}
                onClick={() => setAmount(quantity - 1)}
              >
                <Minus size={18} />
              </button>
              <output aria-label={t("Quantity")}>{quantity}</output>
              <button
                aria-label={t("Increase quantity")}
                disabled={quantity >= limit}
                onClick={() => setAmount(quantity + 1)}
              >
                <Plus size={18} />
              </button>
            </div>
          )}
          <button
            className="primary"
            aria-label={t(
              !p.stock ? "Out of stock" : limit ? "Add to cart" : "View cart",
            )}
            disabled={!p.stock}
            onClick={add}
          >
            <ShoppingCart size={20} />
            {t(!p.stock ? "Out of stock" : limit ? "Add to cart" : "View cart")}
            {quantity > 0 && (
              <bdi aria-live="polite">{money(price * quantity)}</bdi>
            )}
          </button>
        </div>
        <div className="payment inline">
          <Banknote size={19} />
          {t("Cash on delivery")}
        </div>
      </section>
      <section className="details-facts">
        <div>
          <h2 className="inline">
            <SlidersHorizontal size={20} />
            {t("Specifications")}
          </h2>
          <dl>
            {[
              ["Brand", p.brand],
              [
                "Category",
                label(shop.categories.find((c) => c.id === p.category)!),
              ],
              ...info.features.filter(([key]) => !Object.hasOwn(selected, key)),
              ...Object.entries(selected),
            ].map(([key, value]) => (
              <div key={key + "-" + value}>
                <dt>{t(key)}</dt>
                <dd>
                  <bdi>{key === "Category" ? value : t(value)}</bdi>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className="inline">
            <PackageOpen size={22} />
            {t("In the box")}
          </h2>
          <p className="inline" aria-live="polite">
            <Check size={18} />
            {pack && <bdi>{pack.size} × </bdi>}
            {t(info.contents)}
          </p>
          <small>
            {t(
              "Photos show a sample configuration. Your selection appears in the cart.",
            )}
          </small>
        </div>
      </section>
    </>
  );
}

type Props = {
  product?: Product;
  browse: Browse;
  detail: (id: string) => void;
  cart: () => void;
};
export function ProductDetails({ product: p, browse, detail, cart }: Props) {
  const { t, label } = useLocale();
  const { shop } = useShop();
  const [packChoice, setPack] = useState<number | undefined>(() =>
    location.hash.endsWith("/pack") && p?.pack && p.stock >= p.pack.size
      ? p.pack.size
      : undefined,
  );
  const pack = p?.pack?.size === packChoice ? p?.pack : undefined;
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, []);
  if (!p)
    return (
      <div className="stack empty" ref={root}>
        <h1 tabIndex={-1}>{t("Product unavailable")}</h1>
        <button className="secondary" onClick={() => browse("Shop all")}>
          {t("Shop all")}
        </button>
      </div>
    );
  const related = shop.products
    .filter((other) => other.status === "Published" && other.id !== p.id)
    .sort(
      (a, b) =>
        Number(b.category === p.category) - Number(a.category === p.category) ||
        b.sales - a.sales,
    )
    .slice(0, 4);
  return (
    <div className="product-page" ref={root}>
      <div className="crumbs inline">
        <button onClick={() => browse("Home")}>{t("Home")}</button>
        <ChevronRight size={14} className="direction" />
        <button onClick={() => browse(p.category)}>
          <bdi>{label(shop.categories.find((c) => c.id === p.category)!)}</bdi>
        </button>
        <ChevronRight size={14} className="direction" />
        <span>{configuredName(label(p), defaults(p))}</span>
      </div>
      <div className="product-layout">
        <ProductGallery p={p} packed={!!pack} />
        <Purchase p={p} cart={cart} pack={pack} setPack={setPack} />
      </div>
      {related.length > 0 && (
        <section className="related">
          <h2>{t("You may also like")}</h2>
          <Grid products={related} detail={detail} cart={cart} />
        </section>
      )}
    </div>
  );
}
