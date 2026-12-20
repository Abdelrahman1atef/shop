import { useEffect, useState } from "react";
import {
  Banknote,
  Check,
  ChevronRight,
  MapPin,
  PackageCheck,
  Truck,
  ShoppingBag,
  ClipboardCheck,
} from "lucide-react";
import { nextStage, stages, total, type Order } from "../domain/shop";
import { lineKey } from "../domain/options";
import { Dialog, Photo, LineOptions } from "./components";
import { useShop } from "./ShopProvider";
import { useLocale } from "./locale";
import "./orders.css";

function OrderItems({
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
function Advance({ order }: { order: Order }) {
  const { send } = useShop();
  const { t } = useLocale();
  const next = nextStage(order.stage);
  return next ? (
    <button
      className="secondary"
      onClick={() =>
        send(
          {
            type: "advance",
            role: "admin",
            id: order.id,
            stage: order.stage,
            date: new Date().toISOString(),
          },
          "Order updated",
        )
      }
    >
      {next === "Shipped" ? <Truck size={18} /> : <PackageCheck size={18} />}
      {t(next === "Shipped" ? "Mark as shipped" : "Mark as delivered")}
    </button>
  ) : null;
}

export function OrderDetails({
  order,
  manage = false,
}: {
  order: Order;
  manage?: boolean;
}) {
  const { t, date, rtl } = useLocale();
  const { send } = useShop();
  const delivery = order.delivery;
  const current = order.receivedAt ? 3 : stages.indexOf(order.stage);
  const moments = [
    order.date,
    order.shippedAt,
    order.deliveredAt,
    order.receivedAt,
  ];
  return (
    <div className="order-detail stack">
      <section className="purchase-panel stack">
        <div className="between">
          <h2>{t("Order progress")}</h2>
          <span className={"pill " + order.stage}>{t(order.stage)}</span>
        </div>
        <ol className="journey">
          {["Processing", "Shipped", "Delivered", "Receipt confirmed"].map(
            (name, i) => {
              const Icon = [ShoppingBag, Truck, PackageCheck, ClipboardCheck][
                i
              ];
              const at = moments[i];
              return (
                <li
                  key={name}
                  className={i <= current ? "reached" : ""}
                  aria-current={current === i ? "step" : undefined}
                >
                  <span>
                    {i < current ? <Check size={19} /> : <Icon size={19} />}
                  </span>
                  <strong>{t(name)}</strong>
                  {at && (
                    <small>
                      {date(at)}
                      {at.includes("T") && (
                        <>
                          {" "}
                          ·{" "}
                          <bdi>
                            {new Date(at).toLocaleTimeString(
                              rtl ? "ar-EG" : "en-GB",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                                timeZone: "UTC",
                              },
                            )}{" "}
                            UTC
                          </bdi>
                        </>
                      )}
                    </small>
                  )}
                </li>
              );
            },
          )}
        </ol>
        {manage ? (
          <Advance order={order} />
        ) : order.stage === "Delivered" && !order.receivedAt ? (
          <button
            className="primary"
            onClick={() =>
              send(
                {
                  type: "receive",
                  id: order.id,
                  date: new Date().toISOString(),
                },
                "Receipt confirmed",
              )
            }
          >
            {t("Confirm receipt")}
          </button>
        ) : null}
      </section>
      <div className="receipt-columns">
        <section className="purchase-panel stack">
          <h2>{t("Order summary")}</h2>
          <OrderItems order={order} detail />
        </section>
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
      </div>
    </div>
  );
}

export function Orders({
  orders,
  manage = false,
  open,
}: {
  orders: Order[];
  manage?: boolean;
  open?: (id: string) => void;
}) {
  const { t, date } = useLocale();
  const { clear } = useShop();
  const [id, select] = useState("");
  const active = orders.find((o) => o.id === id);
  useEffect(() => {
    if (!active && id) select("");
  }, [active, id]);
  return (
    <>
      <div className={manage ? "order-grid" : "history-grid"}>
        {orders.map((o) => (
          <section className="order" key={o.id}>
            <div className="between">
              <strong>
                {t("Order")} #{o.id}
              </strong>
              <span className={"pill " + o.stage}>{t(o.stage)}</span>
            </div>
            <small>
              {date(o.date)}
              {o.receivedAt && " · " + t("Receipt confirmed")}
            </small>
            {manage && o.delivery && (
              <div className="inline destination">
                <MapPin size={16} />
                <bdi>
                  {o.delivery.recipient} · {o.delivery.district}
                </bdi>
              </div>
            )}
            <OrderItems order={o} />
            <button
              className="text-link"
              onClick={() => (open ? open(o.id) : select(o.id))}
            >
              {t("View details")}
              <ChevronRight className="direction" size={16} />
            </button>
            {manage && <Advance order={o} />}
          </section>
        ))}
      </div>
      {manage && active && (
        <Dialog
          title={t("Order") + " #" + active.id}
          close={() => {
            select("");
            clear();
          }}
        >
          <OrderDetails order={active} manage />
        </Dialog>
      )}
    </>
  );
}
