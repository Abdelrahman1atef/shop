import { useForm } from "react-hook-form";
import { Ban, MapPin, X } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { Button, Card } from "@shop/core/ui";
import { total } from "@shop/shared/domain/shop";
import type { Customer } from "@shop/shared/domain/customers";
import { useShop } from "@shop/shared/state/use_shop";

/**
 * One customer, in full: their orders, the addresses those orders went to, the internal note
 * and the switch that stops them ordering.
 *
 * The order facts are read from the orders themselves, so this panel cannot disagree with the
 * order board. The note and the status are the only things saved here, and they are saved on
 * the customer record — a field on the order would be a second copy that drifts.
 */
export function CustomerDetailSection({
  customer,
  close,
}: {
  customer: Customer;
  close: () => void;
}) {
  const { t, number, money, date } = useLocale();
  const { send } = useShop();
  const blocked = customer.status === "blocked";
  const { register, handleSubmit, formState } = useForm<{ note: string }>({
    defaultValues: { note: customer.note },
  });
  const saveNote = handleSubmit(({ note }) => {
    send(
      {
        type: "customer",
        role: "admin",
        phone: customer.phone,
        note,
        at: new Date().toISOString(),
      },
      "Customer note saved",
    );
  });
  const setStatus = (status: "active" | "blocked") => {
    send(
      {
        type: "customer",
        role: "admin",
        phone: customer.phone,
        status,
        at: new Date().toISOString(),
      },
      status === "blocked" ? "Customer blocked" : "Customer unblocked",
    );
  };
  return (
    <section
      className="panel customers-detail stack"
      aria-label={t("Customer details")}
    >
      <div className="between customers-detail__head">
        <div>
          <h2>
            <bdi>{customer.name}</bdi>
          </h2>
          <small className="customer-row__phone" dir="ltr">
            {customer.displayPhone}
          </small>
        </div>
        <div className="inline">
          <span className={"pill " + (blocked ? "Rejected" : "Published")}>
            {t(blocked ? "Blocked" : "Active")}
          </span>
          <Button variant="text" onClick={close}>
            <X size={16} />
            {t("Close")}
          </Button>
        </div>
      </div>

      <dl className="customer-facts">
        <div>
          <dt>{t("Orders")}</dt>
          <dd>{number(customer.orderCount)}</dd>
        </div>
        <div>
          <dt>{t("Spent")}</dt>
          <dd>
            <bdi>{money(customer.spent)}</bdi>
          </dd>
        </div>
        <div>
          <dt>{t("First order")}</dt>
          <dd>{date(customer.firstOrder)}</dd>
        </div>
        <div>
          <dt>{t("Last order")}</dt>
          <dd>{date(customer.lastOrder)}</dd>
        </div>
      </dl>
      {customer.cancelled > 0 && (
        <p className="muted">
          {t(
            "{{count}} cancelled orders are counted here and left out of the spend.",
            { count: number(customer.cancelled) },
          )}
        </p>
      )}

      <div className="stack">
        <h3>{t("Addresses")}</h3>
        <ul className="customer-addresses stack">
          {customer.addresses.map((address) => (
            <li key={address.address + address.city + address.district}>
              <span className="inline">
                <MapPin size={16} aria-hidden />
                <strong>
                  <bdi>{address.label || address.district}</bdi>
                </strong>
              </span>
              <small className="muted">
                <bdi>{address.address}</bdi>
                {" · "}
                <bdi>{address.district}</bdi>
                {" · "}
                <bdi>{address.city}</bdi>
              </small>
            </li>
          ))}
        </ul>
      </div>

      <div className="stack">
        <h3>{t("Orders")}</h3>
        <ul className="customer-orders stack">
          {customer.orders.map((order) => (
            <li key={order.id} className="between">
              <span className="inline">
                <strong dir="ltr">#{order.id}</strong>
                <small className="muted">{date(order.date)}</small>
              </span>
              <span className="inline">
                {order.cancelledAt && (
                  <span className="pill Rejected">{t("Cancelled")}</span>
                )}
                <span className="pill">{t(order.stage)}</span>
                <bdi>
                  {money(
                    total(order.items) +
                      (order.deliveryFee ?? 0) +
                      // The district's fee is money the buyer paid, so the row adds up to the
                      // spend figure above it instead of falling short by that amount.
                      (order.districtFee ?? 0),
                  )}
                </bdi>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <Card size="compact" className="stack">
        <h3>{t("Internal note")}</h3>
        <form className="stack" onSubmit={saveNote}>
          <label className="field">
            <span className="field__label">{t("Note")}</span>
            <textarea
              rows={3}
              maxLength={300}
              aria-label={t("Note")}
              placeholder={t("Call before dispatch, for example.")}
              {...register("note")}
            />
            <span className="field__hint">
              {t("Only staff see this. It never appears on an order.")}
            </span>
          </label>
          <div className="between">
            <small className="muted">
              {customer.updatedAt
                ? t("Last change {{date}}", { date: date(customer.updatedAt) })
                : t("No change yet")}
            </small>
            <Button type="submit" disabled={formState.isSubmitting}>
              {t("Save note")}
            </Button>
          </div>
        </form>
        <div className="between customers-detail__status">
          <small className="muted">
            {blocked
              ? t(
                  "A blocked number cannot place an order. Their existing orders are untouched.",
                )
              : t("A block stops this number from placing new orders.")}
          </small>
          <Button
            variant={blocked ? "secondary" : "danger"}
            onClick={() => setStatus(blocked ? "active" : "blocked")}
          >
            <Ban size={16} />
            {t(blocked ? "Unblock" : "Block")}
          </Button>
        </div>
      </Card>
    </section>
  );
}
