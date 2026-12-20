import { useState } from "react";
import { DeliveryFields, type LocationState } from "./DeliveryFields";
import "./checkout.css";
import {
  ArrowRight,
  Banknote,
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { available, total, nextOrderId } from "../../core/domain/shop";
import {
  cartCount,
  configuredName,
  defaults,
  lineKey,
  validOptions,
} from "../../core/domain/options";
import { Photo, LineOptions } from "../../core/ui/components";
import { useLocale } from "../../core/ui/locale";
import { useShop } from "../../core/ui/ShopProvider";

export function Cart({
  mode,
  go,
  close,
  placed,
}: {
  mode: "quick" | "cart" | "checkout";
  go: (route: "cart" | "checkout") => void;
  close: () => void;
  placed: (id: string) => void;
}) {
  const { shop, send } = useShop();
  const { t, label, money } = useLocale();
  const [gps, status] = useState<LocationState>("idle");
  const [fee, rateChanged] = useState<number>();
  const checkout = mode === "checkout";
  const quick = mode === "quick";
  const items = shop.cart.map(({ id, quantity, options, packSize }) => {
    const product = shop.products.find((p) => p.id === id)!;
    const selection = options ?? defaults(product);
    const limit =
      Math.floor((product.stock - cartCount(shop.cart, id)) / (packSize ?? 1)) +
      quantity;
    return {
      ...product,
      packSize,
      price: packSize ? (product.pack?.price ?? 0) : product.price,
      quantity,
      limit,
      options: selection,
      key: lineKey(id, selection, packSize),
      valid:
        validOptions(product, selection) &&
        (!packSize || product.pack?.size === packSize),
    };
  });
  const contents =
    JSON.stringify(shop.zones) +
    JSON.stringify(
      items.map(({ key, quantity, price, version }) => [
        key,
        quantity,
        price,
        version,
      ]),
    );
  const [reviewed, review] = useState(contents);
  const changed = checkout && reviewed !== contents;
  const invalid = items.some(
    (p) => !available(p) || !p.valid || p.quantity > p.limit,
  );
  if (!items.length)
    return (
      <section className="stack purchase-panel cart-empty">
        <ShoppingBag size={40} />
        <h1>{t("Your cart is empty.")}</h1>
        <button className="primary" onClick={close}>
          {t("Continue shopping")}
        </button>
      </section>
    );
  const lines = (
    <div className="stack cart-items">
      {items.map((p) => {
        const change = (value: number) =>
          send({
            type: "quantity",
            id: p.id,
            options: p.options,
            value,
            packSize: p.packSize,
          });
        if (p.status !== "Published" || !p.valid)
          return (
            <div key={p.key} className="between">
              <p className="warning">{t("Product unavailable")}</p>
              {!checkout && (
                <button className="secondary" onClick={() => change(0)}>
                  {t("Remove")}
                </button>
              )}
            </div>
          );
        const bad = !available(p) || p.quantity > p.limit;
        return (
          <div key={p.key} className="line cart-line">
            <Photo image={p.image} />
            <div>
              <strong>
                {configuredName(label(p), p.options)}{" "}
                {checkout && "× " + p.quantity}
              </strong>
              <LineOptions options={p.options} packSize={p.packSize} />
              <small>
                <bdi>{money(p.price)}</bdi> ·{" "}
                {t(p.packSize ? "per pack" : "per unit")}
              </small>
              {bad && <p className="warning">{t("Unavailable quantity")}</p>}
              {!checkout && (
                <div className="inline">
                  <div className="stepper inline">
                    <button
                      aria-label={t("Decrease quantity")}
                      disabled={p.quantity <= 1 || p.limit < 1 || !available(p)}
                      onClick={() => change(Math.min(p.limit, p.quantity - 1))}
                    >
                      <Minus size={15} />
                    </button>
                    {p.quantity}
                    <button
                      disabled={p.quantity >= p.limit || bad}
                      aria-label={t("Increase quantity")}
                      onClick={() => change(p.quantity + 1)}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                  <button
                    className="icon"
                    aria-label={[
                      t("Remove"),
                      configuredName(label(p), p.options),
                      ...(p.packSize ? [t("Pack of"), p.packSize] : []),
                      ...Object.values(p.options).map((value) => t(value)),
                    ].join(" ")}
                    onClick={() => change(0)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              )}
            </div>
            <bdi>{money(p.price * p.quantity)}</bdi>
          </div>
        );
      })}
    </div>
  );
  const amount = total(
    items.filter((p) => available(p) && p.valid && p.quantity <= p.limit),
  );
  const summary = (
    <>
      {checkout && (
        <>
          <div className="between muted">
            <span>{t("Subtotal")}</span>
            <bdi>{money(amount)}</bdi>
          </div>
          <div className="between muted">
            <span>{t("Delivery fee")}</span>
            <bdi>
              {fee === undefined
                ? "—"
                : fee === 0
                  ? t("Free delivery")
                  : money(fee)}
            </bdi>
          </div>
        </>
      )}
      <div className="between">
        <h3>{t(checkout ? "Total" : "Subtotal")}</h3>
        <strong className="summary-amount">
          <bdi>
            {checkout && fee === undefined
              ? "—"
              : money(amount + (checkout ? (fee ?? 0) : 0))}
          </bdi>
        </strong>
      </div>
      {invalid && (
        <small className="warning">
          {t("Review unavailable items in your cart.")}
        </small>
      )}
      {changed && !invalid && (
        <div role="alert" className="warning stack">
          {t("Your cart changed. Check the updated items and prices.")}
          <button
            type="button"
            className="secondary"
            onClick={() => review(contents)}
          >
            {t("Accept updated cart")}
          </button>
        </div>
      )}
      {!quick && (
        <div className="payment-note stack">
          <strong className="inline">
            <Banknote size={19} />
            {t("Cash on delivery")}
          </strong>
          <small>{t("Demo order only. No payment or shipment.")}</small>
        </div>
      )}
      {checkout ? (
        <button
          type="submit"
          form="delivery-form"
          className="primary"
          disabled={
            fee === undefined || changed || invalid || gps === "pending"
          }
        >
          {t("Place demo order")}
          <ArrowRight className="direction" size={18} />
        </button>
      ) : (
        <button
          className="primary"
          disabled={invalid}
          onClick={() => go("checkout")}
        >
          {t("Checkout")}
          <ArrowRight className="direction" size={18} />
        </button>
      )}
      {quick ? (
        <button className="secondary" onClick={() => go("cart")}>
          {t("View cart")}
        </button>
      ) : (
        <button
          className="text-link"
          onClick={checkout ? () => go("cart") : close}
        >
          {t(checkout ? "Back to cart" : "Continue shopping")}
        </button>
      )}
    </>
  );
  if (quick)
    return (
      <>
        {lines}
        {summary}
      </>
    );
  return (
    <div className="shopping-flow stack">
      <h1>{t(checkout ? "Checkout" : "Shopping cart")}</h1>
      <div className="checkout-columns">
        {checkout ? (
          <DeliveryFields
            gps={gps}
            rateChanged={rateChanged}
            status={status}
            place={(delivery, remember) => {
              if (invalid || changed || fee === undefined) return;
              if (
                send({
                  type: "checkout",
                  date: new Date().toISOString(),
                  delivery,
                  remember,
                  expectedFee: fee,
                })
              )
                placed(nextOrderId(shop));
            }}
          />
        ) : (
          <div className="purchase-panel stack">{lines}</div>
        )}
        <aside className="purchase-panel stack order-summary">
          <h2>{t("Order summary")}</h2>
          {checkout ? (
            lines
          ) : (
            <div className="between muted">
              <span>{t("Items")}</span>
              <b>{items.reduce((n, i) => n + i.quantity, 0)}</b>
            </div>
          )}
          {summary}
        </aside>
      </div>
    </div>
  );
}
