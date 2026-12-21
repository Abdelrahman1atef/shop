import { useState } from "react";
import { LifeBuoy, MessageSquareWarning, XCircle } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useOrderActor } from "../../../../state/session";
import { useShop } from "../../../../state/use_shop";
import type { CaseKind, Order } from "../../../../domain/shop";
import {
  cancelRefusal,
  cancelWindowEnds,
  caseReturn,
  orderStatus,
} from "../../../../domain/order_service";
import { ComplaintDialog } from "../widgets/ComplaintDialog";
import "../styles/orders.css";

const caseLabel: Record<CaseKind, string> = {
  cancel: "Cancellation",
  return: "Return request",
  complaint: "Complaint",
};

/**
 * What a person can do to an order once it exists: cancel it inside the store's own window,
 * report a problem, and see every request they have made with its reference and its date.
 *
 * The cancel button appears only while the command that enforces the window would accept it. A
 * closed window is explained rather than hidden, because a person who came to cancel and finds
 * no button does not know whether the store forgot or refused.
 */
export function OrderSupportSection({
  order,
  manage = false,
}: {
  order: Order;
  manage?: boolean;
}) {
  const { t, date, number } = useLocale();
  const { send } = useShop();
  const actor = useOrderActor();
  const [complaining, setComplaining] = useState(false);
  const refusal = cancelRefusal(order, new Date().toISOString());
  // How much of the 30 minutes is left, so the button says when it stops being there.
  const minutesLeft = Math.max(
    0,
    Math.ceil(
      (cancelWindowEnds(order) - Date.parse(new Date().toISOString())) / 60000,
    ),
  );
  const cases = order.cases ?? [];
  const status = orderStatus(order);
  return (
    <section className="purchase-panel stack support-panel">
      <div className="between">
        <h2 className="inline">
          <LifeBuoy size={20} />
          {t("Help with this order")}
        </h2>
        <span className={"pill " + status}>{t(status)}</span>
      </div>
      {order.cancelledAt && (
        <p className="muted">
          {t("Cancelled on {{date}}.", {
            date: date(order.cancelledAt),
          })}{" "}
          {t("The order never shipped, and the stock went back.")}
        </p>
      )}
      {!manage && !order.cancelledAt && (
        <div className="inline support-actions">
          {refusal === undefined && (
            <button
              className="secondary"
              onClick={() =>
                send(
                  {
                    type: "cancel",
                    id: order.id,
                    date: new Date().toISOString(),
                    actor,
                  },
                  "Order cancelled",
                )
              }
            >
              <XCircle size={18} />
              {t("Cancel order")}
            </button>
          )}
          <button className="secondary" onClick={() => setComplaining(true)}>
            <MessageSquareWarning size={18} />
            {t("Report a problem")}
          </button>
        </div>
      )}
      {refusal === undefined && (
        <small className="muted">
          {minutesLeft === 1
            ? t("You can cancel this order for another 1 minute.")
            : t("You can cancel this order for another {{minutes}} minutes.", {
                minutes: number(minutesLeft),
              })}
        </small>
      )}
      {refusal === "closed" && (
        <small className="muted">
          {t("The 30-minute cancellation window has closed.")}
        </small>
      )}
      {refusal === "moved" && (
        <small className="muted">
          {t("This order has shipped, so it can no longer be cancelled.")}
        </small>
      )}
      <h3>{t("Support requests")}</h3>
      {cases.length ? (
        <ul className="case-list">
          {cases.map((entry) => {
            const back = caseReturn(order, entry);
            return (
              <li key={entry.ref}>
                <span>
                  <strong>{t(caseLabel[entry.kind])}</strong>{" "}
                  <bdi>{entry.ref}</bdi>
                  <small>
                    {date(entry.at)}
                    {entry.note && (
                      <>
                        {" · "}
                        <bdi>{entry.note}</bdi>
                      </>
                    )}
                  </small>
                </span>
                {back && (
                  <span className={"pill " + back.status}>{t(back.status)}</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <small className="muted">{t("Nothing reported on this order.")}</small>
      )}
      {complaining && (
        <ComplaintDialog order={order} close={() => setComplaining(false)} />
      )}
    </section>
  );
}
