import { useState } from "react";
import { Truck } from "lucide-react";
import {
  catalog,
  groupCart,
  keyOf,
  quote,
  stages,
  subtotal,
  suppliers,
  type Choice,
  type Line,
} from "../../data/model/responses/market_preview";
import {
  Badge,
  choiceLink,
  market,
  useMarket,
  Variant,
} from "../widgets/market";
import { Photo } from "../../../../core/ui";
import { Dialog } from "../../../../shared/presentation/widgets/AppDialog";
import { useLocale } from "../../../../core/i18n/index";

export function AddLine({
  choice,
  quantity = 1,
}: {
  choice: Choice;
  quantity?: number;
}) {
  const { t } = useLocale();
  const { data, update } = useMarket();
  const { stock, price } = quote(data, choice);
  const line = data.cart.find((l) => keyOf(l.choice) === keyOf(choice));
  const blocked = line && line.price !== price;
  return blocked ? (
    <a className="secondary" href={market + "/cart"}>
      {t("Review cart")}
    </a>
  ) : (
    <button
      className="primary"
      disabled={(line?.quantity ?? 0) + quantity > stock}
      onClick={() =>
        update((d) => {
          const found = d.cart.find((l) => keyOf(l.choice) === keyOf(choice));
          if (found) found.quantity += quantity;
          else d.cart.push({ choice, price, quantity });
        }, "Added to preview cart")
      }
    >
      {t("Add to cart")}
    </button>
  );
}
function Detail({ line }: { line: Line }) {
  const { t, money } = useLocale();
  const p = catalog[line.choice.product];
  return (
    <div className="inline">
      <div className="mk-thumb">
        <Photo image={p.image} />
      </div>
      <div>
        <a className="text-link" href={choiceLink(line.choice)}>
          {p.brand} {t(p.name)}
        </a>
        <small>
          <Variant choice={line.choice} />
        </small>
        <div>
          {line.quantity} × {money(line.price)}
        </div>
      </div>
    </div>
  );
}
export function Basket() {
  const { data, update } = useMarket();
  const { t, money } = useLocale();
  const [review, set] = useState("");
  const groups = groupCart(data);
  const total = groups.reduce((sum, g) => sum + subtotal(g.lines) + g.fee, 0);
  const fingerprint = JSON.stringify(
    groups.map((g) => ({ ...g, days: data.profiles[g.seller].days })),
  );
  const invalid = data.cart.some((l) => {
    const o = quote(data, l.choice);
    return o.stock < l.quantity || o.price !== l.price;
  });
  return (
    <>
      <h1>{t("Shopping cart")}</h1>
      {!groups.length ? (
        <a className="text-link" href={market + "/shop"}>
          {t("Your cart is empty. Shop supplies.")}
        </a>
      ) : (
        <div className="mk-split">
          <div className="stack">
            {groups.map((g) => (
              <section key={g.seller} className="mk-panel stack">
                <div className="between">
                  <h2>{suppliers[g.seller].name}</h2>
                  <span className="inline">
                    <Truck size={18} />
                    {data.profiles[g.seller].days} {t("days")}
                  </span>
                </div>
                {g.lines.map((l) => {
                  const key = keyOf(l.choice),
                    o = quote(data, l.choice);
                  const change = (quantity: number) =>
                    update((d) => {
                      d.cart = d.cart.flatMap((v) =>
                        key !== keyOf(v.choice)
                          ? [v]
                          : quantity
                            ? [{ ...v, quantity }]
                            : [],
                      );
                    });
                  return (
                    <div className="mk-row" key={key}>
                      <Detail line={l} />
                      <div className="mk-actions">
                        <button
                          className="secondary"
                          disabled={l.quantity === 1}
                          aria-label={t("Decrease quantity")}
                          onClick={() => change(l.quantity - 1)}
                        >
                          −
                        </button>
                        {l.quantity}
                        <button
                          className="secondary"
                          disabled={l.quantity >= o.stock}
                          aria-label={t("Increase quantity")}
                          onClick={() => change(l.quantity + 1)}
                        >
                          +
                        </button>
                        <button className="text-link" onClick={() => change(0)}>
                          {t("Remove")}
                        </button>
                      </div>
                      {o.stock < l.quantity && (
                        <a className="warning" href={choiceLink(l.choice)}>
                          {t("Insufficient stock. Compare offers.")}
                        </a>
                      )}
                      {o.price !== l.price && (
                        <button
                          className="warning"
                          onClick={() =>
                            update((d) => {
                              d.cart.find(
                                (v) => keyOf(v.choice) === key,
                              )!.price = o.price;
                            })
                          }
                        >
                          {t("Accept new price")} {money(o.price)}
                        </button>
                      )}
                    </div>
                  );
                })}
                <div className="between">
                  <span>
                    {t("Delivery")} · {money(g.fee)}
                  </span>
                  <strong>{money(subtotal(g.lines) + g.fee)}</strong>
                </div>
              </section>
            ))}
          </div>
          <div className="mk-panel stack">
            <h2>{t("Order summary")}</h2>
            {groups.map((g) => (
              <div className="between" key={g.seller}>
                {suppliers[g.seller].name}
                <bdi>{money(subtotal(g.lines) + g.fee)}</bdi>
              </div>
            ))}
            <h3 className="between">
              {t("Total")} <bdi>{money(total)}</bdi>
            </h3>
            <p>{t("Pay each supplier on delivery. Simulation only.")}</p>
            <button
              className="primary"
              disabled={invalid}
              onClick={() => set(fingerprint)}
            >
              {t("Review order")}
            </button>
          </div>
        </div>
      )}
      {review && (
        <Dialog title={t("Review order")} close={() => set("")}>
          {groups.map((g) => (
            <div className="stack" key={g.seller}>
              <strong>
                {suppliers[g.seller].name} · {money(subtotal(g.lines) + g.fee)}
              </strong>
              <small>
                {t("Delivery")} · {money(g.fee)} ·{" "}
                {data.profiles[g.seller].days} {t("days")}
              </small>
              {g.lines.map((l) => (
                <Detail line={l} key={keyOf(l.choice)} />
              ))}
            </div>
          ))}
          <strong>
            {t("Total")} · {money(total)}
          </strong>
          {(invalid || review !== fingerprint) && (
            <div role="alert">{t("Cart changed. Review again.")}</div>
          )}
          <button
            className="primary"
            disabled={invalid || review !== fingerprint}
            onClick={() => {
              if (
                update((d) => {
                  d.orders.unshift({
                    id:
                      "K-" +
                      (Math.max(
                        2048,
                        ...d.orders.map((o) => Number(o.id.slice(2))),
                      ) +
                        1),
                    deliveries: groups,
                  });
                  d.cart = [];
                }, "Demo order placed")
              ) {
                set("");
                location.hash = market + "/orders";
              }
            }}
          >
            {t("Confirm demo order")}
          </button>
        </Dialog>
      )}
    </>
  );
}
export function History() {
  const { data, update, page } = useMarket();
  const { t, money } = useLocale();
  const again = page === "again";
  return (
    <>
      <div className="between">
        <h1>{t(again ? "Buy Again" : "My purchases")}</h1>
        <a className="text-link" href={market + (again ? "/cart" : "/again")}>
          {t(again ? "Review cart" : "Buy Again")}
        </a>
      </div>
      {data.orders.map((o) => (
        <section key={o.id} className="stack">
          <h2>
            <bdi>{o.id}</bdi>
          </h2>
          {o.deliveries.map((g) => (
            <div className="mk-panel stack" key={g.seller}>
              <div className="between">
                <h3>
                  {suppliers[g.seller].name} ·{" "}
                  <bdi>
                    {o.id}-{g.seller + 1}
                  </bdi>
                </h3>
                <Badge status={g.stage} />
              </div>
              {!again && (
                <div className="between">
                  <span>
                    {t("Delivery")} · {money(g.fee)}
                  </span>
                  <strong>
                    {t("Invoice")} · {money(g.fee + subtotal(g.lines))}
                  </strong>
                </div>
              )}
              {!again && g.stage !== "Cancelled" && (
                <ol className="mk-timeline" aria-label={t("Delivery progress")}>
                  {stages.slice(0, 5).map((step, i) => {
                    const position =
                      g.stage === "Delayed" ? 3 : stages.indexOf(g.stage);
                    return (
                      <li
                        key={step}
                        aria-current={i === position ? "step" : undefined}
                        data-reached={i <= position}
                      >
                        {t(step)}
                      </li>
                    );
                  })}
                </ol>
              )}
              {g.lines.map((l) => {
                const offer = quote(data, l.choice),
                  unavailable = offer.stock < l.quantity;
                const key = o.id + "-" + keyOf(l.choice);
                return (
                  <div className="mk-row" key={key}>
                    <Detail line={l} />
                    {again ? (
                      <>
                        {offer.price !== l.price && (
                          <strong className="warning">
                            {t("Price changed")} · <del>{money(l.price)}</del> →{" "}
                            {money(offer.price)}
                          </strong>
                        )}
                        {unavailable ? (
                          <a className="text-link" href={choiceLink(l.choice)}>
                            {t("Unavailable · Compare alternatives")}
                          </a>
                        ) : (
                          <AddLine choice={l.choice} quantity={l.quantity} />
                        )}
                      </>
                    ) : (
                      g.stage === "Delivered" &&
                      (data.returns[key] ? (
                        <Badge status={data.returns[key]} />
                      ) : (
                        <button
                          className="secondary"
                          onClick={() =>
                            update((d) => {
                              d.returns[key] = "Pending";
                            })
                          }
                        >
                          {t("Request return")}
                        </button>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
