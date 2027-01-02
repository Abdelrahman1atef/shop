import { useLocale } from "@shop/core/i18n";
import type { CartLine } from "../../../domain/cart";
import { cartAmount, cartInvalid } from "../../../domain/cart";

export function CartTotals({
  lines,
  checkout = false,
  fee,
  districtFee,
  district,
}: {
  lines: CartLine[];
  checkout?: boolean;
  /** The delivery charge in total: the sellers' own fees plus the district's. */
  fee?: number;
  /** The district's own amount, shown on its own line rather than folded into `fee`. */
  districtFee?: number;
  /** The district the fee belongs to, printed with it. */
  district?: string;
}) {
  const { t, money } = useLocale();
  const amount = cartAmount(lines);
  // Two fees, two lines: what the sellers charge for their shipments, and what the address
  // costs. The buyer adds them up and gets the number they are charged.
  const sellersFee = fee === undefined ? undefined : Math.max(0, fee - (districtFee ?? 0));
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
              {sellersFee === undefined
                ? "—"
                : fee === 0
                  ? t("Free delivery")
                  : money(sellersFee)}
            </bdi>
          </div>
          {!!districtFee && (
            <div className="between muted" data-district-fee={district ?? ""}>
              <span>
                {t("District fee")}
                {district ? (
                  <>
                    {" · "}
                    <bdi>{district}</bdi>
                  </>
                ) : null}
              </span>
              <bdi>{money(districtFee)}</bdi>
            </div>
          )}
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
