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
import { RatingLine } from "@shop/shared/presentation/widgets/product/RatingLine";
import { DispatchNote } from "@shop/shared/presentation/widgets/DispatchNote";
import { useShop } from "@shop/shared/state/use_shop";
import { catalogSource } from "@shop/shared/state/catalog";
import { useUiStore } from "@shop/shared/state/ui_store";
import {
  configuredName,
  defaults,
  lineKey,
  validOptions,
} from "@shop/shared/domain/options";
import { dispatchOn } from "@shop/shared/domain/dispatch";
import {
  categoryRank,
  selectionStock,
  variantSignature,
} from "@shop/shared/domain/availability";
import { productRating } from "@shop/shared/domain/ratings";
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
  const { t, label, money, number, date, rtl, plural } = useLocale();
  const openCart = useUiStore((state) => state.open);
  const navigate = useNavigate();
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
  // The shelf the buyer is actually looking at: the offer's count for the chosen size, not the
  // listing's total, when the listing counts its sizes.
  const shelf = selectionStock(offer, selected);
  const soldOut = !stock || (shelf.perVariant && shelf.units === 0);
  const signature = variantSignature(offer, selected);
  const inCart = shop.cart.reduce(
    (sum, line) =>
      line.id === p.id &&
      variantSignature(offer, line.options ?? defaults(p)) === signature
        ? sum + line.quantity * (line.packSize ?? 1)
        : sum,
    0,
  );
  const remaining = Math.max(0, Math.min(stock, shelf.units) - inCart);
  const limit = Math.floor(remaining / units);
  // What the badge counts is the format on screen, not the listing's single units: a pack that
  // cannot be filled used to sit under "245 in stock" while its own button said "Out of stock".
  const formatStock = Math.floor(Math.max(0, Math.min(stock, shelf.units)) / units);
  const quantity = Math.min(amount, limit);
  const info = productInfo(p, selected);
  /**
   * What the shop wrote about this listing, in the language the interface is in. The API sends
   * both descriptions; a listing that carries only one is shown in that one rather than in
   * nothing, because a product page that cannot describe the product is not doing its job.
   */
  const description = rtl
    ? (p.descriptionAr ?? p.description)
    : (p.description ?? p.descriptionAr);
  const rating = productRating(shop.reviews, p.id);
  const rank = categoryRank(shop.products, p);
  const category = shop.categories.find((c) => c.id === p.category);
  const leaves = dispatchOn(new Date().toISOString(), supplier);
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
          <span className={formatStock ? "availability" : "sold-out"}>
            {formatStock ? (
              <>
                <i />
                {units > 1 ? (
                  t("{{count}} packs in stock", { count: number(formatStock) })
                ) : (
                  <>
                    {number(formatStock)} {t("in stock")}
                  </>
                )}
              </>
            ) : (
              t("Out of stock")
            )}
          </span>
        </div>
        <h1 tabIndex={-1}>{configuredName(label(p), selected)}</h1>
        <div className="purchase-signals inline">
          {rating.count ? (
            <RatingLine average={rating.average} count={rating.count} size={16} />
          ) : (
            // The API serves no reviews yet, so this store knows nothing about them. Saying
            // "No reviews yet" would assert that nobody reviewed it, which is not what an
            // empty read means.
            catalogSource() === "demo" && (
              <small className="muted">{t("No reviews yet")}</small>
            )
          )}
          {rank && rank.rank <= 10 && category && (
            <small className="rank">
              {t("#{{rank}} in {{category}}", {
                rank: number(rank.rank),
                category: label(category),
              })}
            </small>
          )}
        </div>
        {description ? (
          <p className="muted">{description}</p>
        ) : (
          info.summary && <p className="muted">{t(info.summary)}</p>
        )}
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
            {leaves && (
              <>
                {" · "}
                <span>
                  {t("Leaves the supplier on {{date}}", {
                    date: date(leaves.slice(0, 10)),
                  })}
                </span>
              </>
            )}
          </p>
        )}
        <DispatchNote supplier={supplier} />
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
          <Choices p={p} offer={offer} selected={selected} onChange={chooseOption} />
          {soldOut && (
            <p className="warning" role="status">
              {t("This option is out of stock. Choose another one.")}
            </p>
          )}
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
              soldOut ? "Out of stock" : limit ? "Add to cart" : "View cart",
            )}
            disabled={soldOut}
            onClick={add}
          >
            <ShoppingCart size={20} />
            {t(soldOut ? "Out of stock" : limit ? "Add to cart" : "View cart")}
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
        {supplier && (
          <div className="delivery-facts stack">
            <span className="inline">
              <Truck size={18} />
              {plural("Ships in {{count}} working days", supplier.prepDays)}
            </span>
            <span className="inline">
              <Undo2 size={18} />
              {plural("Returns within {{count}} days", supplier.returnWindowDays)}
            </span>
            {returnPolicyFor(supplier, rtl ? "ar" : "en") && (
              <small className="muted">
                <bdi>{returnPolicyFor(supplier, rtl ? "ar" : "en")}</bdi>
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
              ["Category", category ? label(category) : p.category],
              ...info.features.filter(([key]) => !Object.hasOwn(selected, key)),
              ...Object.entries(selected),
              // The listing's own facts, as the shop recorded them.
              ...(p.specs ?? []).map((spec): [string, string] => [spec, ""]),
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
