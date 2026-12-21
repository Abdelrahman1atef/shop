import { useState } from "react";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../../../state/use_shop";
import { useOrderActor } from "../../../../state/session";
import type { Order } from "../../../../domain/shop";
import type { ShipmentItem } from "../../../../domain/shipments";
import { Dialog } from "../../../../presentation/widgets/AppDialog";

/**
 * Asks to return one delivered line. The quantity is capped at what is still returnable on that
 * line, and the request carries a reason, which is what the supplier decides it on.
 */
export function ReturnRequestDialog({
  order,
  item,
  left,
  close,
}: {
  order: Order;
  item: ShipmentItem;
  /** Units of this line not already on a live return. */
  left: number;
  close: () => void;
}) {
  const { t, number } = useLocale();
  const { send } = useShop();
  const actor = useOrderActor();
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState("");
  const submit = () => {
    const done = send(
      {
        type: "returnRequest",
        orderId: order.id,
        offerId: item.offerId,
        quantity,
        reason,
        date: new Date().toISOString(),
        actor,
      },
      "Return requested",
    );
    if (done) close();
  };
  return (
    <Dialog title={t("Request a return")} close={close}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <p className="muted">
          <bdi>{item.name}</bdi> · <bdi>{item.sku}</bdi>
        </p>
        <label className="stack">
          <span>{t("Quantity to return")}</span>
          <input
            type="number"
            aria-label={t("Quantity to return")}
            min={1}
            max={left}
            value={quantity}
            onChange={(event) =>
              setQuantity(
                Math.min(left, Math.max(1, Number(event.target.value) || 1)),
              )
            }
          />
          <small className="muted">
            {t("{{count}} of this line can still be returned", {
              count: number(left),
            })}
          </small>
        </label>
        <label className="stack">
          <span>{t("Reason for the return")}</span>
          <textarea
            aria-label={t("Reason for the return")}
            value={reason}
            maxLength={200}
            rows={3}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <button
          className="primary"
          disabled={quantity < 1 || quantity > left || reason.trim().length < 3}
        >
          {t("Send request")}
        </button>
      </form>
    </Dialog>
  );
}
