import { useLocale } from "../../../../core/i18n";
import type { CartLine } from "../../../domain/cart";
import { cartAmount, cartInvalid } from "../../../domain/cart";

export function CartTotals({
  lines,
  checkout = false,
  fee,
}: {
  lines: CartLine[];
  checkout?: boolean;
  fee?: number;
}) {
  const { t, money } = useLocale();
  const amount = cartAmount(lines);
  return (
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
      {cartInvalid(lines) && (
        <small className="warning">
          {t("Review unavailable items in your cart.")}
        </small>
      )}
    </>
  );
}
