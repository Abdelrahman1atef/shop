import { LineOptions, Photo } from "@shop/core/ui";
import { useLocale } from "@shop/core/i18n";
import { lineKey } from "../../../../domain/options";
import { total, type Order } from "../../../../domain/shop";
import { BuyAgainButton } from "./BuyAgainButton";

export function OrderItems({
  order,
  detail = false,
  buyAgain = false,
}: {
  order: Order;
  detail?: boolean;
  /** The shopper's own order: every line offers to be bought again. */
  buyAgain?: boolean;
}) {
  const { t, label, money, number } = useLocale();
  return (
    <>
      {order.items.map((item) => (
        <div
          className="line"
          key={lineKey(item.id, item.options, item.packSize)}
        >
          <Photo image={item.image} missing={item.photoMissing} />
          <span>
            <bdi>{label(item)}</bdi> × {number(item.quantity)}
            <LineOptions options={item.options} packSize={item.packSize} />
            {detail && (
              <small>
                <bdi>{money(item.price)}</bdi>{" "}
                {t(item.packSize ? "per pack" : "per unit")}
              </small>
            )}
            {buyAgain && <BuyAgainButton order={order} item={item} compact />}
          </span>
          <bdi>{money(item.price * item.quantity)}</bdi>
        </div>
      ))}
      {order.deliveryFee !== undefined && (
        <div className="between muted">
          <small>{t("Delivery fee")}</small>
          <bdi>{money(order.deliveryFee)}</bdi>
        </div>
      )}
      {!!order.districtFee && (
        <div className="between muted">
          <small>
            {t("District fee")}
            {order.delivery?.district ? ` · ${order.delivery.district}` : ""}
          </small>
          <bdi>{money(order.districtFee)}</bdi>
        </div>
      )}
      <div className="between order-total">
        <strong>{t("Total")}</strong>
        <strong>
          <bdi>
            {money(
              total(order.items) + (order.deliveryFee ?? 0) + (order.districtFee ?? 0),
            )}
          </bdi>
        </strong>
      </div>
    </>
  );
}
