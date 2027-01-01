import { useState } from "react";
import { useLocale } from "@shop/core/i18n";
import { returnPolicyFor } from "../../../../domain/suppliers";
import { useShop } from "../../../../state/use_shop";
import type { Role, Order } from "../../../../domain/shop";
import type { Shipment, ShipmentItem } from "../../../../domain/shipments";
import { supplierById, type Supplier } from "../../../../domain/suppliers";
import {
  returnWindowEnds,
  returnWindowOpen,
  shipsOn,
} from "../../../../domain/order_service";
import { ReturnRequestDialog } from "../widgets/ReturnRequestDialog";
import { RateLineDialog } from "../widgets/RateLineDialog";
import { reviewedLine } from "../../../../domain/ratings";
import { Stars } from "../../../../presentation/widgets/product/RatingLine";
import "../styles/orders.css";

/**
 * One order can arrive as several shipments, one per supplier, and each one carries its own
 * supplier's processing time, return window and return policy. This section is where the buyer
 * reads those facts and asks to return a delivered line, and where staff decide the request.
 *
 * The window shown here is the same function the `return` command checks, so a button is never
 * offered for a request that would be refused.
 */
export function OrderShipmentsSection({
  order,
  manage = false,
  role = "admin",
}: {
  order: Order;
  manage?: boolean;
  role?: Role;
}) {
  const { t, label, date, number, money, language } = useLocale();
  const { shop, send } = useShop();
  const suppliers = shop.suppliers ?? [];
  const now = new Date().toISOString();
  const [asking, setAsking] = useState<{
    shipment: Shipment;
    item: ShipmentItem;
    left: number;
  }>();
  const [rating, setRating] = useState<ShipmentItem>();
  const shipments = order.shipments ?? [];
  const processing = (supplier: Supplier | undefined) => {
    const days = supplier?.prepDays ?? 1;
    return days === 0
      ? t("Ships the same day")
      : days === 1
        ? t("Ships in 1 day")
        : t("Ships in {{days}} days", { days: number(days) });
  };
  const window = (shipment: Shipment, supplier: Supplier | undefined) => {
    const ends = returnWindowEnds(shipment, supplier);
    if (ends === undefined) return t("Returns open after delivery");
    const closed = !returnWindowOpen(shipment, supplier, now);
    return closed
      ? t("Return window closed on {{date}}", { date: date(new Date(ends).toISOString()) })
      : t("Returns open until {{date}}", { date: date(new Date(ends).toISOString()) });
  };
  const left = (shipment: Shipment, supplier: Supplier | undefined) => {
    const ends = returnWindowEnds(shipment, supplier);
    if (ends === undefined || !returnWindowOpen(shipment, supplier, now)) return "";
    const days = Math.max(
      0,
      Math.ceil((ends - Date.parse(now)) / (24 * 60 * 60 * 1000)),
    );
    return days === 0
      ? t("Last day to return")
      : days === 1
        ? t("1 day left to return")
        : t("{{days}} days left to return", { days: number(days) });
  };
  const returned = (shipment: Shipment, item: ShipmentItem) =>
    shipment.returns
      .filter((entry) => entry.sku === item.sku && entry.status !== "Rejected")
      .reduce((sum, entry) => sum + entry.quantity, 0);
  const decide = (
    shipment: Shipment,
    item: ShipmentItem,
    entry: Shipment["returns"][number],
    status: "Accepted" | "Rejected" | "Received",
  ) =>
    send(
      {
        type: "returnStatus",
        role,
        supplier: shipment.supplier,
        orderId: order.id,
        offerId: item.offerId,
        sku: entry.sku,
        at: entry.at ?? "",
        status,
      },
      "Return updated",
    );
  return (
    <section className="purchase-panel stack shipments-panel">
      <h2>{t("Shipments")}</h2>
      {!shipments.length && (
        <small className="muted">
          {t("This order carries no shipment record, so it has no return window.")}
        </small>
      )}
      {shipments.map((shipment, index) => {
        const supplier = supplierById(suppliers, shipment.supplier);
        // The name the order carries is the seller's own; the book is the fallback for an order
        // that predates it, and the id is the last resort rather than the label.
        const seller =
          shipment.supplierName || shipment.supplierAr
            ? label({
                name: shipment.supplierName ?? shipment.supplier,
                ar: shipment.supplierAr,
              })
            : supplier
              ? label(supplier)
              : shipment.supplier;
        const leaves = shipsOn(order.date, supplier);
        return (
          <article className="shipment stack" key={shipment.supplier + index}>
            <div className="between">
              <strong>{seller}</strong>
              <span className={"pill " + shipment.stage}>
                {t(shipment.stage)}
              </span>
            </div>
            <small className="muted">
              {processing(supplier)} · {window(shipment, supplier)}
              {left(shipment, supplier) && <> · {left(shipment, supplier)}</>}
              {supplier && (
                <>
                  {" · "}
                  {t("{{days}}-day return window", {
                    days: number(supplier.returnWindowDays),
                  })}
                </>
              )}
            </small>
            {supplier?.returnPolicy && (
              <p className="return-policy muted">
                <bdi>{returnPolicyFor(supplier, language === "ar" ? "ar" : "en")}</bdi>
              </p>
            )}
            {shipment.stage === "Processing" && !shipment.shippedAt && leaves && (
              <small className="muted">
                {t("Leaves the supplier on {{date}}", {
                  date: date(leaves.slice(0, 10)),
                })}
              </small>
            )}
            {shipment.items.map((item) => {
              const left = item.quantity - returned(shipment, item);
              const open = returnWindowOpen(shipment, supplier, now) && left > 0;
              return (
                <div className="line" key={item.offerId}>
                  <span>
                    <bdi>{label(item)}</bdi> × {number(item.quantity)}
                    <small>
                      {/* A SKU is a fact; the offer id is a key. The API's offer rows carry no
                          SKU, so the mapper put the id there - never print it as one. */}
                      {item.sku && item.sku !== item.offerId && (
                        <>
                          <bdi>{item.sku}</bdi> ·{" "}
                        </>
                      )}
                      <bdi>{money(item.price)}</bdi>
                    </small>
                    {!manage && open && (
                      <button
                        className="secondary reorder"
                        onClick={() => setAsking({ shipment, item, left })}
                      >
                        {t("Request a return")}
                      </button>
                    )}
                    {!manage && (
                      <LineReview
                        order={order}
                        item={item}
                        delivered={shipment.stage === "Delivered"}
                        ask={() => setRating(item)}
                      />
                    )}
                  </span>
                  <bdi>{money(item.price * item.quantity)}</bdi>
                </div>
              );
            })}
            {shipment.returns.map((entry) => {
              const item = shipment.items.find(
                (candidate) => candidate.sku === entry.sku,
              );
              const asked = entry.at ?? "";
              return (
                <div
                  className="between return-row"
                  key={entry.sku + asked}
                >
                  <span>
                    <strong>{t("Return")}</strong> <bdi>{entry.sku}</bdi> ×{" "}
                    {number(entry.quantity)}
                    <small>
                      {asked ? date(asked) : ""} · <bdi>{entry.reason}</bdi>
                    </small>
                  </span>
                  <span className="inline">
                    <span className={"pill " + entry.status}>
                      {t(entry.status)}
                    </span>
                    {manage && item && entry.status === "Requested" && (
                      <>
                        <button
                          className="secondary"
                          onClick={() => decide(shipment, item, entry, "Accepted")}
                        >
                          {t("Accept return")}
                        </button>
                        <button
                          className="secondary"
                          onClick={() => decide(shipment, item, entry, "Rejected")}
                        >
                          {t("Reject return")}
                        </button>
                      </>
                    )}
                    {manage && item && entry.status === "Accepted" && (
                      <button
                        className="secondary"
                        onClick={() => decide(shipment, item, entry, "Received")}
                      >
                        {t("Mark return received")}
                      </button>
                    )}
                  </span>
                </div>
              );
            })}
          </article>
        );
      })}
      {asking && (
        <ReturnRequestDialog
          order={order}
          item={asking.item}
          left={asking.left}
          close={() => setAsking(undefined)}
        />
      )}
      {rating && (
        <RateLineDialog
          order={order}
          item={rating}
          close={() => setRating(undefined)}
        />
      )}
    </section>
  );
}

/**
 * The review state of one delivered line: the rating already written, or the way to write one.
 * A line that was not delivered offers neither, because a review of it is not something the
 * store would accept.
 */
function LineReview({
  order,
  item,
  delivered,
  ask,
}: {
  order: Order;
  item: ShipmentItem;
  delivered: boolean;
  ask: () => void;
}) {
  const { shop } = useShop();
  const { t, number } = useLocale();
  if (!delivered) return null;
  const written = reviewedLine(shop.reviews, order.id, item.offerId);
  if (written) {
    return (
      <small className="reviewed inline">
        <Stars value={written.rating} />
        {t("You rated this {{count}} out of 5", {
          count: number(written.rating),
        })}
      </small>
    );
  }
  return (
    <button className="secondary reorder" onClick={ask}>
      {t("Rate this item")}
    </button>
  );
}
