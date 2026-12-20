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
import { AdvanceOrderButton } from "./AdvanceOrderButton";
import "../styles/orders.css";

export function OrderProgress({
  order,
  manage = false,
}: {
  order: Order;
  manage?: boolean;
}) {
  const { t, date, rtl } = useLocale();
  const { send } = useShop();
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
        <span className={"pill " + order.stage}>{t(order.stage)}</span>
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
                        <bdi>
                          {new Date(at).toLocaleTimeString(
                            rtl ? "ar-EG" : "en-GB",
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                              timeZone: "UTC",
                            },
                          )}{" "}
                          UTC
                        </bdi>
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
