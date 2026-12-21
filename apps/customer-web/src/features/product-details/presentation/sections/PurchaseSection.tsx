import { useState } from "react";
import { useNavigate } from "react-router";
import {
  Banknote,
  Bookmark,
  Check,
  Minus,
  PackageOpen,
  Plus,
  ShoppingCart,
  SlidersHorizontal,
  Truck,
  Undo2,
} from "lucide-react";
import { routeNames } from "@shop/core/router/route_names";
import { useLocale } from "@shop/core/i18n";
import { PriceTag } from "@shop/shared/presentation/widgets/product/PriceTag";
import { useShop } from "@shop/shared/state/use_shop";
import { useUiStore } from "@shop/shared/state/ui_store";
import {
  cartCount,
  configuredName,
  defaults,
  lineKey,
  validOptions,
} from "@shop/shared/domain/options";
import { shipsOn } from "@shop/shared/domain/order_service";
import { supplierById } from "@shop/shared/domain/suppliers";
import type { Offer } from "@shop/shared/domain/offers";
import type { Product } from "@shop/shared/domain/shop";
import { returnPolicyFor } from "@shop/shared/domain/suppliers";
import { productInfo } from "../../data/model/responses/product_info";
import { useProductDetailsStore } from "../../state/product_details_store";
import { Choices } from "../widgets/Choices";
import { AddToListDialog } from "@shop/shared/presentation/widgets/AddToListDialog";

export function PurchaseSection({
  p,
  offer,
}: {
  p: Product;
  /** The supplier's offer the page is showing: its price, stock, SKU and terms. */
  offer?: Offer;
}) {
  const { shop, send } = useShop();
  const { t, label, money, number, date, rtl } = useLocale();
  const openCart = useUiStore((state) => state.open);
  const navigate = useNavigate();
  // The seller behind the lead offer is the one that prepares and takes back this listing.
  const seller = shop.suppliers?.find(
    (supplier) => supplier.id === p.offers?.[0]?.supplier,
  );
  const packSize = useProductDetailsStore((state) => state.packSize);
  const choosePack = useProductDetailsStore((state) => state.choosePack);
  const pack = p.pack?.size === packSize ? p.pack : undefined;
  const [selection, chooseOption] = useState(() => defaults(p));
  const selected = validOptions(p, selection) ? selection : defaults(p);
  const [amount, setAmount] = useState(1);
  const [listing, setListing] = useState(false);
  const units = pack?.size ?? 1;
  // A product's own price and stock mirror its lead offer; another supplier's offer is its own.
  const price = pack?.price ?? offer?.price ?? p.price;
  const stock = offer?.stock ?? p.stock;
  const supplier = supplierById(shop.suppliers ?? [], offer?.supplier ?? "");
  const remaining = Math.max(0, stock - cartCount(shop.cart, p.id));
  const limit = Math.floor(remaining / units);
  const quantity = Math.min(amount, limit);
  const info = productInfo(p, selected);
  const add = () => {
    if (!limit) {
      openCart("cart");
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
        offerId: offer?.id,
        value: (existing?.quantity ?? 0) + quantity,
        options: selected,
        packSize: pack?.size,
      })
    ) {
      setAmount(1);
      openCart("cart");
    }
  };
  return (
    <>
      <section className="purchase" aria-label={t("Product details")}>
        <div className="purchase-meta inline">
          <strong>{p.brand}</strong>
          <span>
            {t("SKU")} <bdi>{offer?.sku ?? p.id}</bdi>
          </span>
          <span className={stock ? "availability" : "sold-out"}>
            {stock ? (
              <>
                <i />
                {number(stock)} {t("in stock")}
              </>
            ) : (
              t("Out of stock")
            )}
          </span>
        </div>
        <h1 tabIndex={-1}>{configuredName(label(p), selected)}</h1>
        {info.summary && <p className="muted">{t(info.summary)}</p>}
        <PriceTag
          product={
            pack
              ? { ...p, price, original: pack.original }
              : { ...p, price, original: offer?.original ?? p.original }
          }
        />
        {supplier && (
          <p className="offer-facts muted">
            <span>{label(supplier)}</span>{" · "}
            <span>
              {supplier.prepDays === 0
                ? t("Ships the same day")
                : supplier.prepDays === 1
                  ? t("Ships in 1 day")
                  : t("Ships in {{days}} days", {
                      days: number(supplier.prepDays),
                    })}
            </span>{" · "}
            <span>
              {t("{{days}}-day return window", {
                days: number(supplier.returnWindowDays),
              })}
            </span>
            {shipsOn(new Date().toISOString(), supplier) && (
              <>
                {" · "}
                <span>
                  {t("Leaves the supplier on {{date}}", {
                    date: date(
                      shipsOn(new Date().toISOString(), supplier)!.slice(0, 10),
                    ),
                  })}
                </span>
              </>
            )}
          </p>
        )}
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
                        choosePack(choice?.size);
                        setAmount(1);
                      }}
                    />
                    <span>
                      <strong>
                        {choice
                          ? t("Pack of") + " " + number(choice.size)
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
          <Choices p={p} selected={selected} onChange={chooseOption} />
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
              <output aria-label={t("Quantity")}>
                {number(quantity)}
              </output>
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
            className="primary btn--lg"
            aria-label={t(
              !stock ? "Out of stock" : limit ? "Add to cart" : "View cart",
            )}
            disabled={!stock}
            onClick={add}
          >
            <ShoppingCart size={20} />
            {t(!stock ? "Out of stock" : limit ? "Add to cart" : "View cart")}
            {quantity > 0 && (
              <bdi aria-live="polite">{money(price * quantity)}</bdi>
            )}
          </button>
          <button className="secondary" onClick={() => setListing(true)}>
            <Bookmark size={18} />
            {t("Add to list")}
          </button>
        </div>
        <div className="payment inline">
          <Banknote size={19} />
          {t("Cash on delivery")}
        </div>
        {seller && (
          <div className="delivery-facts stack">
            <span className="inline">
              <Truck size={18} />
              {t("Ships in")} {number(seller.prepDays)}{" "}
              {t(seller.prepDays === 1 ? "working day" : "working days")}
            </span>
            <span className="inline">
              <Undo2 size={18} />
              {t("Returns within")} {number(seller.returnWindowDays)}{" "}
              {t(seller.returnWindowDays === 1 ? "day" : "days")}
            </span>
            {returnPolicyFor(seller, rtl ? "ar" : "en") && (
              <small className="muted">
                <bdi>{returnPolicyFor(seller, rtl ? "ar" : "en")}</bdi>
              </small>
            )}
            <button
              className="text-link"
              onClick={() => navigate(routeNames.customer.returns)}
            >
              {t("Read the return policy")}
            </button>
          </div>
        )}
      </section>
      {listing && (
        <AddToListDialog
          product={p}
          quantity={Math.max(1, quantity)}
          close={() => setListing(false)}
        />
      )}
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
            {pack && <bdi>{number(pack.size)} × </bdi>}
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
