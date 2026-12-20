import { useLocale } from "@shop/core/i18n";
import type { Order } from "../../../../domain/shop";
import { OrderDeliveryPanel } from "../widgets/OrderDeliveryPanel";
import { OrderItems } from "../widgets/OrderItems";
import { OrderProgress } from "../widgets/OrderProgress";
import "../styles/orders.css";

export function OrderDetailsSection({
  order,
  manage = false,
  buyAgain = false,
}: {
  order: Order;
  manage?: boolean;
  buyAgain?: boolean;
}) {
  const { t } = useLocale();
  return (
    <div className="order-detail stack">
      <OrderProgress order={order} manage={manage} />
      <div className="receipt-columns">
        <section className="purchase-panel stack">
          <h2>{t("Order summary")}</h2>
          <OrderItems order={order} detail buyAgain={buyAgain} />
        </section>
        <OrderDeliveryPanel order={order} />
      </div>
    </div>
  );
}
