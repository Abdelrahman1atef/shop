import { useState } from "react";
import {
  ChartColumn,
  Package,
  ShoppingBag,
  Truck,
  ChevronDown,
} from "lucide-react";
import { type Order, type Role, stages, total } from "../../../../domain/shop";
import { salesReport, supplierReport } from "../../../../domain/sales";
import { activeSupplierId } from "../../../../domain/suppliers";
import { useShop } from "../../../../state/use_shop";
import { useLocale } from "@shop/core/i18n";
import { LineOptions, Photo } from "@shop/core/ui";
import { lineKey } from "../../../../domain/options";


function Breakdown({ orders }: { orders: Order[] }) {
  const { date, t, label, money } = useLocale();
  return (
    <div className="report-orders">
      {orders.map((o) => (
        <details key={o.id}>
          <summary>
            <span>
              {t("Order")} #{o.id}
              <small>{date(o.date)}</small>
            </span>
            <span className={"pill " + o.stage}>{t(o.stage)}</span>
            <bdi>{money(total(o.items))}</bdi>
            <ChevronDown size={16} />
          </summary>
          {o.items.map((item) => (
            <div
              className="line"
              key={lineKey(item.id, item.options, item.packSize)}
            >
              <Photo image={item.image} />
              <span>
                <bdi>{label(item)}</bdi> × {item.quantity}
                <LineOptions options={item.options} packSize={item.packSize} />
              </span>
              <bdi>{money(item.price * item.quantity)}</bdi>
            </div>
          ))}
        </details>
      ))}
    </div>
  );
}
export function AccountingView({ role }: { role: Role }) {
  const { shop } = useShop();
  const { t, label, money, date, rtl } = useLocale();
  const [start, from] = useState("");
  const [end, until] = useState("");
  const [stage, filter] = useState<Order["stage"] | "All">("All");
  const [byOrder, switchView] = useState(false);
  // The admin sees the whole marketplace; a supplier sees only its own lines.
  const report =
    role === "admin"
      ? salesReport(shop, role, { start, end, stage })
      : supplierReport(shop, activeSupplierId, { start, end, stage });
  const { orders, units, amounts, gross, products, dates } = report;
  const metrics = [
    { title: "Order value", value: money(gross), icon: ChartColumn },
    { title: "Delivered value", value: money(amounts.Delivered), icon: Truck },
    { title: "Order count", value: orders.length, icon: ShoppingBag },
    { title: "Units ordered", value: units, icon: Package },
  ];
  const dayFormat = new Intl.DateTimeFormat(rtl ? "ar-EG" : "en-GB", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const peak = dates.reduce((max, [, amount]) => Math.max(amount, max), 1);
  const reset = () => {
    from("");
    until("");
    filter("All");
  };
  return (
    <div className="accounting stack">
      <p className="muted">
        {t(
          role === "admin"
            ? "All store orders"
            : "Only your items from each order",
        )}
        . {t("Payment and payout data is unavailable.")}
      </p>
      <div className="report-filters inline">
        <label>
          {t("From")}
          <input
            type="date"
            value={start}
            max={end || undefined}
            onChange={(e) => from(e.target.value)}
          />
        </label>
        <label>
          {t("To")}
          <input
            type="date"
            value={end}
            min={start || undefined}
            onChange={(e) => until(e.target.value)}
          />
        </label>
        <label>
          {t("Status")}
          <select
            value={stage}
            onChange={(e) => filter(e.target.value as typeof stage)}
          >
            {["All", ...stages].map((s) => (
              <option key={s} value={s}>
                {t(s)}
              </option>
            ))}
          </select>
        </label>
        <button
          className="text-link"
          disabled={!start && !end && stage === "All"}
          onClick={reset}
        >
          {t("Clear filters")}
        </button>
      </div>
      {start && end && start > end ? (
        <p role="alert" className="warning">
          {t("Choose an end date on or after the start date.")}
        </p>
      ) : !orders.length ? (
        <p className="panel muted" role="status">
          {t("No sales match these filters.")}
        </p>
      ) : (
        <>
          <div className="metrics" aria-live="polite">
            {metrics.map(({ title, value, icon: Icon }) => (
              <div key={title} className="panel">
                <span className="between">
                  {t(title)}
                  <Icon size={20} />
                </span>
                <strong>
                  <bdi>{value}</bdi>
                </strong>
              </div>
            ))}
          </div>
          <div className="report-charts">
            <section className="panel">
              <h3>{t("Value by order date")}</h3>
              <div
                className="chart-scroll"
                tabIndex={0}
                aria-label={t("Value by order date")}
              >
                <div className="chart">
                  {dates.map(([day, value]) => (
                    <div key={day} className="day-bar" title={date(day)}>
                      <bdi>{money(value)}</bdi>
                      <div
                        style={{
                          height: Math.max(2, Math.round((value / peak) * 104)),
                        }}
                      />
                      <small>{dayFormat.format(new Date(day))}</small>
                    </div>
                  ))}
                </div>
              </div>
            </section>
            <section className="panel">
              <h3>{t("Value by status")}</h3>
              <div className="status-chart" aria-hidden="true">
                {stages.map((s) => (
                  <i
                    key={s}
                    className={s}
                    style={{ width: (amounts[s] / gross) * 100 + "%" }}
                  />
                ))}
              </div>
              {stages.map((s) => (
                <div key={s} className="status-value between">
                  <span className="inline">
                    <i className={s} />
                    {t(s)}
                  </span>
                  <bdi>{money(amounts[s])}</bdi>
                </div>
              ))}
            </section>
          </div>
          <section className="panel sales-lines">
            <div className="between">
              <h3>{t("Sales breakdown")}</h3>
              <div className="breakdown-switch inline">
                <button
                  aria-pressed={!byOrder}
                  onClick={() => switchView(false)}
                >
                  {t("By product")}
                </button>
                <button aria-pressed={byOrder} onClick={() => switchView(true)}>
                  {t("By order")}
                </button>
              </div>
            </div>
            {byOrder ? (
              <Breakdown orders={orders} />
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>{t("Product")}</th>
                    <th>{t("Units")}</th>
                    <th>{t("Order value")}</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map(({ item, units, value }) => (
                    <tr key={item.id}>
                      <th scope="row">
                        <div className="item inline">
                          <Photo image={item.image} />
                          <span>
                            <bdi>{label(item)}</bdi>
                            <small>
                              <bdi>{item.id}</bdi>
                            </small>
                          </span>
                        </div>
                      </th>
                      <td>{units}</td>
                      <td>
                        <bdi>{money(value)}</bdi>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  );
}
