import { useLocale } from "@shop/core/i18n";
import type { Order, Role } from "../../../../domain/shop";
import { OrderDeliveryPanel } from "../widgets/OrderDeliveryPanel";
import { OrderItems } from "../widgets/OrderItems";
import { OrderProgress } from "../widgets/OrderProgress";
import { OrderShipmentsSection } from "./OrderShipmentsSection";
import { OrderSupportSection } from "./OrderSupportSection";
import "../styles/orders.css";

/**
 * One order, for the person who placed it and for the staff member looking at it on the board.
 * `manage` is the staff side: it shows the shipment advance and the return decisions, and leaves
 * the customer's own actions (cancel, report, ask for a return) out.
 */
export function OrderDetailsSection({
  order,
  manage = false,
  role = "admin",
  buyAgain = false,
}: {
  order: Order;
  manage?: boolean;
  role?: Role;
  buyAgain?: boolean;
}) {
  const { t, label } = useLocale();
  return (
    <div className="order-detail stack">
      <OrderProgress order={order} manage={manage} />
      {order.placedBy && (
        <small className="placed-by">
          {t("Placed by {{name}}", { name: label(order.placedBy) })}
        </small>
      )}
      <div className="receipt-columns">
        <section className="purchase-panel stack">
          <h2>{t("Order summary")}</h2>
          <OrderItems order={order} detail buyAgain={buyAgain} />
        </section>
        <OrderDeliveryPanel order={order} />
      </div>
      <OrderShipmentsSection order={order} manage={manage} role={role} />
      <OrderSupportSection order={order} manage={manage} />
    </div>
  );
}
