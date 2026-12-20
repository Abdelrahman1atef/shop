import {
  Check,
  ClipboardCheck,
  PackageCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../../../state/use_shop";
import { stages, type Order } from "../../../../domain/shop";
import { orderStatus } from "../../../../domain/order_service";
import { AdvanceOrderButton } from "./AdvanceOrderButton";
import "../styles/orders.css";

export function OrderProgress({
  order,
  manage = false,
}: {
  order: Order;
  manage?: boolean;
}) {
  const { t, date, time } = useLocale();
  const { send } = useShop();
  const status = orderStatus(order);
  // A cancelled order never moved, so the journey would be four steps it did not take. It says
  // what happened instead, with the one date that matters.
  if (order.cancelledAt) {
    return (
      <section className="purchase-panel stack">
        <div className="between">
          <h2>{t("Order progress")}</h2>
          <span className="pill Cancelled">{t("Cancelled")}</span>
        </div>
        <p className="muted">
          {t("Cancelled on {{date}}.", { date: date(order.cancelledAt) })}
        </p>
        <small className="muted">
          {t("The order never shipped, and the stock went back.")}
        </small>
      </section>
    );
  }
  const current = order.receivedAt ? 3 : stages.indexOf(order.stage);
  const moments = [
    order.date,
    order.shippedAt,
    order.deliveredAt,
    order.receivedAt,
  ];
  return (
    <section className="purchase-panel stack">
      <div className="between">
        <h2>{t("Order progress")}</h2>
        <span className={"pill " + status}>{t(status)}</span>
      </div>
      <ol className="journey">
        {["Processing", "Shipped", "Delivered", "Receipt confirmed"].map(
          (name, i) => {
            const Icon = [ShoppingBag, Truck, PackageCheck, ClipboardCheck][i];
            const at = moments[i];
            return (
              <li
                key={name}
                className={i <= current ? "reached" : ""}
                aria-current={current === i ? "step" : undefined}
              >
                <span>
                  {i < current ? <Check size={19} /> : <Icon size={19} />}
                </span>
                <strong>{t(name)}</strong>
                {at && (
                  <small>
                    {date(at)}
                    {at.includes("T") && (
                      <>
                        {" "}
                        ·{" "}
                        <bdi>{time(at)} UTC</bdi>
                      </>
                    )}
                  </small>
                )}
              </li>
            );
          },
        )}
      </ol>
      {manage ? (
        <AdvanceOrderButton order={order} />
      ) : order.stage === "Delivered" && !order.receivedAt ? (
        <button
          className="primary"
          onClick={() =>
            send(
              { type: "receive", id: order.id, date: new Date().toISOString() },
              "Receipt confirmed",
            )
          }
        >
          {t("Confirm receipt")}
        </button>
      ) : null}
    </section>
  );
}
