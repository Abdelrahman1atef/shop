import { useState } from "react";
import { Star } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../../../state/use_shop";
import type { Order } from "../../../../domain/shop";
import type { ShipmentItem } from "../../../../domain/shipments";
import { Dialog } from "../../../../presentation/widgets/AppDialog";

/**
 * Rates one delivered line of an order. The store refuses a review on a line that has not been
 * delivered and a second review on the same line, so this dialog only ever offers what the
 * command would accept; the note is optional because a rating on its own is an answer.
 */
export function RateLineDialog({
  order,
  item,
  close,
}: {
  order: Order;
  item: ShipmentItem;
  close: () => void;
}) {
  const { t, number, label } = useLocale();
  const { send } = useShop();
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState("");
  const submit = () => {
    const done = send(
      {
        type: "rate",
        orderId: order.id,
        offerId: item.offerId,
        rating,
        text: note.trim() || undefined,
        date: new Date().toISOString(),
      },
      t("Thanks. Your review is saved."),
    );
    if (done) close();
  };
  return (
    <Dialog title={t("Rate this item")} close={close}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          if (rating) submit();
        }}
      >
        <p className="muted">
          <bdi>{label(item)}</bdi>
        </p>
        <div className="rating-picker" role="radiogroup" aria-label={t("Rating")}>
          {[1, 2, 3, 4, 5].map((step) => (
            <label key={step} className={step <= rating ? "on" : undefined}>
              <input
                type="radio"
                name="rating"
                value={step}
                checked={rating === step}
                onChange={() => setRating(step)}
              />
              <Star size={26} fill={step <= rating ? "currentColor" : "none"} aria-hidden />
              <span className="sr-only">
                {t("{{count}} stars", { count: number(step) })}
              </span>
            </label>
          ))}
        </div>
        <label className="stack">
          <span>{t("Add a note (optional)")}</span>
          <textarea
            aria-label={t("Add a note (optional)")}
            value={note}
            maxLength={600}
            rows={4}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <button className="primary" disabled={!rating}>
          {t("Save review")}
        </button>
      </form>
    </Dialog>
  );
}
