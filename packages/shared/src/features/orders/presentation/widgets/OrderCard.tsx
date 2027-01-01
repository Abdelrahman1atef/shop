import { ChevronRight, MapPin } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import type { Order } from "../../../../domain/shop";
import { orderStatus } from "../../../../domain/order_service";
import { AdvanceOrderButton } from "./AdvanceOrderButton";
import { OrderItems } from "./OrderItems";
import "../styles/orders.css";

export function OrderCard({
  order,
  manage = false,
  open,
}: {
  order: Order;
  manage?: boolean;
  open: () => void;
}) {
  const { t, date } = useLocale();
  const status = orderStatus(order);
  return (
    <section className="order">
      {/*
        The whole row opens the order: a thumb aims at a card, not at a chevron. It is a real
        button laid over the card, so the keyboard and a screen reader get one target per row
        instead of a section that pretends to be clickable, and the actions below sit above it.
      */}
      <button
        type="button"
        className="order-open"
        aria-label={t("Open order") + " #" + (order.number ?? order.id)}
        onClick={open}
      />
      <div className="between">
        <strong>
          {t("Order")} #{order.number ?? order.id}
        </strong>
        <span className={"pill " + status}>{t(status)}</span>
      </div>
      <small>
        {date(order.date)}
        {order.receivedAt && " · " + t("Receipt confirmed")}
      </small>
      {manage && order.delivery && (
        <div className="inline destination">
          <MapPin size={16} />
          <bdi>
            {order.delivery.recipient} · {order.delivery.district}
          </bdi>
        </div>
      )}
      <OrderItems order={order} />
      <button className="text-link" onClick={open}>
        {t("View details")}
        <ChevronRight className="direction" size={16} />
      </button>
      {manage && !order.cancelledAt && (
        <div className="order-advance">
          <AdvanceOrderButton order={order} />
        </div>
      )}
    </section>
  );
}
