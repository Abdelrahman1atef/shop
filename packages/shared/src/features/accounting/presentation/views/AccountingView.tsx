import { useEffect, useState } from "react";
import {
  ChartColumn,
  Package,
  ShoppingBag,
  Truck,
  ChevronDown,
} from "lucide-react";
import { type Order, type Role, stages, total } from "../../../../domain/shop";
import { useShopReload } from "../../../../state/use_shop";
import { SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { ScreenState } from "../../../../presentation/widgets/ScreenState";
import { useAccountingScreen } from "../../state/use_accounting_screen";
import { useAccountingStore } from "../../state/accounting_store";
import {
  Pagination,
  usePageSize,
} from "../../../../presentation/widgets/Pagination";
import { useLocale } from "@shop/core/i18n";
import { LineOptions, Photo } from "@shop/core/ui";
import { lineKey } from "../../../../domain/options";
import "../styles/accounting.css";

function Breakdown({ orders }: { orders: Order[] }) {
  const { date, t, label, money, number } = useLocale();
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
                <bdi>{label(item)}</bdi> × {number(item.quantity)}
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
  const reload = useShopReload();
  const { t, label, money, date, rtl, number } = useLocale();
  // The filters live in the store so the report hook and the fields agree on one range.
  const { start, end, stage, view, setStart, setEnd, setStage, setView } =
    useAccountingStore();
  const screen = useAccountingScreen(role);
  const report = screen.status === "success" ? screen.report : undefined;
  const orders = report?.orders ?? [];
  const { units, amounts, gross, products, dates } = report ?? {
    units: 0,
    amounts: { Processing: 0, Shipped: 0, Delivered: 0 },
    gross: 0,
    products: [],
    dates: [],
  };
  const byOrder = view === "order";
  // The report is one document, so its two long lists are paged here: the sales lines and the
  // by-order breakdown each keep their own page and size.
  const [lineSize, setLineSize] = usePageSize("accounting-lines", 25);
  const [linePage, setLinePage] = useState(0);
  const [orderSize, setOrderSize] = usePageSize("accounting-orders", 25);
  const [orderPage, setOrderPage] = useState(0);
  // A new range or stage is a new report, so both lists go back to their first page.
  useEffect(() => {
    setLinePage(0);
    setOrderPage(0);
  }, [start, end, stage]);
  const lineRows = products.slice(linePage * lineSize, (linePage + 1) * lineSize);
  const orderRows = orders.slice(orderPage * orderSize, (orderPage + 1) * orderSize);
  // A range or a stage is a filter; with neither, an empty report means nothing has sold.
  const filtered = Boolean(start || end || stage !== "All");
  const metrics = [
    { title: "Order value", value: money(gross), icon: ChartColumn },
    { title: "Delivered value", value: money(amounts.Delivered), icon: Truck },
    { title: "Order count", value: number(orders.length), icon: ShoppingBag },
    { title: "Units ordered", value: number(units), icon: Package },
  ];
  const dayFormat = new Intl.DateTimeFormat(rtl ? "ar-EG" : "en-GB", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const peak = dates.reduce((max, [, amount]) => Math.max(amount, max), 1);
  const reset = () => {
    setStart("");
    setEnd("");
    setStage("All");
  };
  return (
    <div className="accounting stack">
      <p className="muted">
        {t(
          role === "admin"
            ? "All store orders"
            : "Only your items from each order",
        )}
        . {t("Payment and payout data is unavailable.")}{" "}
        {t("Dates are day/month/year.")}
      </p>
      <div className="report-filters inline">
        <label>
          {t("From")}
          <input
            type="date"
            lang={rtl ? "ar-EG" : "en-GB"}
            dir="ltr"
            value={start}
            max={end || undefined}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          {t("To")}
          <input
            type="date"
            lang={rtl ? "ar-EG" : "en-GB"}
            dir="ltr"
            value={end}
            min={start || undefined}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        <label>
          {t("Status")}
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value as typeof stage)}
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
      {start && end && start > end && (
        <p role="alert" className="warning">
          {t("Choose an end date on or after the start date.")}
        </p>
      )}
      {!(start && end && start > end) && (
        <ScreenState
          screen={screen}
          loading={
            <SkeletonGroup label={t("Loading the report…")}>
              <SkeletonCards count={4} height={110} />
            </SkeletonGroup>
          }
          empty={
            orders.length
              ? undefined
              : filtered
                ? {
                    title: t("No sales match these filters."),
                    action: { label: t("Clear filters"), onClick: reset },
                  }
                : { title: t("No sales yet.") }
          }
          errorTitle={t("We could not load the report.")}
          onRetry={reload}
          retryLabel={t("Retry")}
        >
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
                            height: Math.max(
                              2,
                              Math.round((value / peak) * 104),
                            ),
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
                    onClick={() => setView("product")}
                  >
                    {t("By product")}
                  </button>
                  <button
                    aria-pressed={byOrder}
                    onClick={() => setView("order")}
                  >
                    {t("By order")}
                  </button>
                </div>
              </div>
              {byOrder ? (
                <Breakdown orders={orderRows} />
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
                    {lineRows.map(({ item, units, value }) => (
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
                        <td>{number(units)}</td>
                        <td>
                          <bdi>{money(value)}</bdi>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {byOrder ? (
                <Pagination
                  page={orderPage}
                  pageSize={orderSize}
                  total={orders.length}
                  onPage={setOrderPage}
                  onPageSize={(size) => {
                    setOrderSize(size);
                    setOrderPage(0);
                  }}
                  label={t("Order pages")}
                />
              ) : (
                <Pagination
                  page={linePage}
                  pageSize={lineSize}
                  total={products.length}
                  onPage={setLinePage}
                  onPageSize={(size) => {
                    setLineSize(size);
                    setLinePage(0);
                  }}
                  label={t("Sales pages")}
                />
              )}
            </section>
          </>
        </ScreenState>
      )}
    </div>
  );
}
