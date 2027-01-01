import { useState } from "react";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../../../state/use_shop";
import type { Order } from "../../../../domain/shop";
import { Dialog } from "../../../../presentation/widgets/AppDialog";

/**
 * Reports a problem with an order. It opens a case with a reference the person can quote; it
 * changes nothing about the order itself, because a complaint is a conversation, not a state.
 */
export function ComplaintDialog({
  order,
  close,
}: {
  order: Order;
  close: () => void;
}) {
  const { t } = useLocale();
  const { send } = useShop();
  const [note, setNote] = useState("");
  const submit = () => {
    const done = send(
      {
        type: "complaint",
        orderId: order.id,
        note,
        date: new Date().toISOString(),
      },
      "Complaint received",
    );
    if (done) close();
  };
  return (
    <Dialog title={t("Report a problem")} close={close}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <p className="muted">
          {t("Order")} #{order.number ?? order.id}
        </p>
        <label className="stack">
          <span>{t("What went wrong?")}</span>
          <textarea
            aria-label={t("What went wrong?")}
            value={note}
            maxLength={200}
            rows={4}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <button className="primary" disabled={note.trim().length < 3}>
          {t("Send complaint")}
        </button>
      </form>
    </Dialog>
  );
}
