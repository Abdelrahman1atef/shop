import { LineOptions, Photo } from "../../../../core/ui";
import { useLocale } from "../../../../core/i18n";
import { lineKey } from "../../../../shared/domain/options";
import { total, type Order } from "../../../../shared/domain/shop";

export function OrderItems({
  order,
  detail = false,
}: {
  order: Order;
  detail?: boolean;
}) {
  const { t, label, money } = useLocale();
  return (
    <>
      {order.items.map((item) => (
        <div
          className="line"
          key={lineKey(item.id, item.options, item.packSize)}
        >
          <Photo image={item.image} />
          <span>
            <bdi>{label(item)}</bdi> × {item.quantity}
            <LineOptions options={item.options} packSize={item.packSize} />
            {detail && (
              <small>
                <bdi>{item.id}</bdi> · <bdi>{money(item.price)}</bdi>{" "}
                {t(item.packSize ? "per pack" : "per unit")}
              </small>
            )}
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
      <div className="between order-total">
        <strong>{t("Total")}</strong>
        <strong>
          <bdi>{money(total(order.items) + (order.deliveryFee ?? 0))}</bdi>
        </strong>
      </div>
    </>
  );
}
