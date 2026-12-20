import { Banknote, MapPin } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import type { Order } from "../../../../domain/shop";
import "../styles/orders.css";

export function OrderDeliveryPanel({ order }: { order: Order }) {
  const { t } = useLocale();
  const delivery = order.delivery;
  return (
    <section className="purchase-panel stack">
      <h2 className="inline">
        <MapPin size={20} />
        {t("Delivery address")}
      </h2>
      {delivery ? (
        <div className="address-copy">
          <strong>
            <bdi>{delivery.recipient}</bdi>
          </strong>
          <bdi dir="ltr">{delivery.phone}</bdi>
          <bdi>{delivery.address}</bdi>
          <bdi>
            {delivery.district} · {delivery.city}
            {delivery.country && " · " + delivery.country}
          </bdi>
          {delivery.pin && (
            <small>
              <bdi dir="ltr">
                {delivery.pin.latitude}, {delivery.pin.longitude}
              </bdi>
            </small>
          )}
          {delivery.notes && (
            <p>
              <bdi>{delivery.notes}</bdi>
            </p>
          )}
        </div>
      ) : (
        <small>{t("No address recorded for this sample order.")}</small>
      )}
      <strong className="inline">
        <Banknote size={18} />
        {t("Cash on delivery")}
      </strong>
      <small>{t("Demo order only. No payment or shipment.")}</small>
    </section>
  );
}
