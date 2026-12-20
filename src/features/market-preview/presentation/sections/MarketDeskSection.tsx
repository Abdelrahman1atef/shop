import { type ReactNode, useState } from "react";
import {
  ArrowUpRight,
  Boxes,
  ClipboardCheck,
  Truck,
  Store,
  Users,
  ChartColumn,
  LayoutDashboard,
  Settings,
  BookOpen,
  LifeBuoy,
  Wallet,
  Tags,
  PackageOpen,
} from "lucide-react";
import {
  catalog,
  defaultChoice,
  keyOf,
  quote,
  stages,
  subtotal,
  suppliers,
  type Preview,
} from "../../data/model/responses/market_preview";
import {
  market,
  MarketBar,
  useMarket,
  useLoading,
  Variant,
} from "../widgets/market";
import { Directory } from "./DirectorySection";
import { useLocale } from "../../../../core/i18n/index";
import { Records } from "../widgets/Records";
import "../styles/market-desk.css";

const tabs = {
  home: ["Overview", LayoutDashboard],
  people: ["People", Users],
  applications: ["Marketplace", Store],
  catalog: ["Catalog", Boxes],
  orders: ["Commerce", Truck],
  finance: ["Finance", Wallet],
  marketing: ["Marketing", Tags],
  content: ["Content", BookOpen],
  operations: ["Operations", LifeBuoy],
  governance: ["Governance", Settings],
  products: ["Products", Boxes],
  inventory: ["Inventory", PackageOpen],
  pricing: ["Pricing", Tags],
  returns: ["Returns", ClipboardCheck],
  delivery: ["Delivery", Truck],
  store: ["Storefront", Store],
  customers: ["Customers", Users],
  team: ["Team", Users],
  reports: ["Reports", ChartColumn],
  support: ["Support", LifeBuoy],
} as const;
type Tab = keyof typeof tabs;
const adminTabs: Tab[][] = [
  ["home", "people", "applications"],
  ["catalog", "orders", "finance"],
  ["marketing", "content", "operations", "governance"],
];
const supplierTabs: Tab[][] = [
  ["home", "products", "inventory", "pricing"],
  ["orders", "returns", "delivery", "store", "customers"],
  ["finance", "team", "reports", "support"],
];
export function MarketDesk({
  admin = false,
  children,
}: {
  admin?: boolean;
  children: (page: string, seller: number) => ReactNode;
}) {
  const { t } = useLocale();
  const { page, param } = useMarket();
  const [seller, choose] = useState(0);
  const loading = useLoading();
  const title = (id: Tab) =>
    t(id === "orders" && !admin ? "Orders" : tabs[id][0]);
  const groups = admin ? adminTabs : supplierTabs;
  const id = groups.flat().find((k) => k === page) ?? "home";
  const scope = admin ? undefined : seller;
  return (
    <>
      <MarketBar>
        <strong>{t(admin ? "Super admin" : "Supplier portal")}</strong>
        {!admin && (
          <select
            aria-label={t("Supplier")}
            value={seller}
            onChange={(e) => {
              choose(+e.target.value);
              location.hash = market;
            }}
          >
            {suppliers.map((s, i) => (
              <option key={i} value={i}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </MarketBar>
      <div className="mk-desk mk-width">
        <div role="navigation" className="mk-sidebar">
          {groups.map((group, i) => (
            <div key={i}>
              {group.map((k) => {
                const Icon = tabs[k][1];
                return (
                  <a
                    key={k}
                    href={market + "/" + k}
                    aria-current={id === k ? "page" : undefined}
                  >
                    <Icon size={18} />
                    {title(k)}
                  </a>
                );
              })}
            </div>
          ))}
        </div>
        <main
          className="stack"
          tabIndex={-1}
          id="preview-main"
          key={id + seller + param}
        >
          <div className="between">
            <h1>
              {id === "home"
                ? t(admin ? "Marketplace overview" : "Today at") +
                  (admin ? "" : " " + suppliers[seller].name)
                : title(id)}
            </h1>
            {!admin && (
              <a
                className="text-link"
                href={"/" + market + "/suppliers/" + seller}
              >
                {t("View store")}
                <ArrowUpRight size={17} />
              </a>
            )}
          </div>
          {loading ? (
            <p role="status">{t("Loading preview…")}</p>
          ) : id === "home" ? (
            <Overview seller={scope} />
          ) : id === "orders" || id === "returns" ? (
            <Fulfillment seller={scope} />
          ) : id === "team" || id === "people" ? (
            <Directory
              organization={admin ? undefined : suppliers[seller].name}
            />
          ) : id === "finance" || id === "reports" ? (
            <Statements seller={scope} />
          ) : (
            children(id, seller)
          )}
        </main>
      </div>
    </>
  );
}
function shipments(data: Preview, seller?: number) {
  return data.orders.flatMap((o) =>
    o.deliveries
      .filter((g) => seller === undefined || g.seller === seller)
      .map((g) => ({ ...g, id: o.id + "-" + (g.seller + 1) })),
  );
}
function Overview({ seller }: { seller?: number }) {
  const { t, money } = useLocale();
  const { data } = useMarket();
  const admin = seller === undefined,
    all = shipments(data, seller);
  const review = data.submissions.filter((s) =>
    admin
      ? s.status === "Pending"
      : s.seller === seller && s.status === "Rejected",
  );
  const tasks: [string, number, string][] = [
    ["New orders", all.filter((g) => g.stage === "New").length, "orders"],
    [
      "Pending shipments",
      all.filter((g) =>
        ["Processing", "Ready to ship", "Delayed"].includes(g.stage),
      ).length,
      "orders",
    ],
    admin
      ? [
          "Supplier applications",
          Object.values(data.applications).filter((s) => s === "Pending")
            .length,
          "applications",
        ]
      : [
          "Low stock",
          catalog.filter(
            (p) => quote(data, defaultChoice(p.id, seller)).stock < 5,
          ).length,
          "inventory",
        ],
    [
      admin ? "Catalog reviews" : "Rejected submissions",
      review.length,
      admin ? "catalog" : "products",
    ],
  ];
  const sales = [18, 31, 22, 47, 34, 48, 61].map(
    (v) => v * (admin ? 3 : seller + 1) * 10000,
  );
  return (
    <>
      <div className="mk-tasks">
        {tasks.map(([label, count, to]) => (
          <a key={label} href={market + "/" + to}>
            <span className="between">
              {t(label)}
              <ArrowUpRight size={18} />
            </span>
            <strong>{count}</strong>
          </a>
        ))}
      </div>
      <div className="mk-split">
        <section className="mk-panel stack">
          <h2>{t("Needs attention")}</h2>
          {admin &&
            Object.entries(data.applications)
              .filter(([, s]) => s === "Pending")
              .map(([name]) => (
                <a
                  className="mk-row"
                  href={market + "/applications"}
                  key={name}
                >
                  {name}
                  <strong>{t("Verify documents")}</strong>
                </a>
              ))}
          {all
            .filter((g) =>
              ["New", "Delayed", "Ready to ship"].includes(g.stage),
            )
            .map((g) => (
              <a className="mk-row" href={market + "/orders"} key={g.id}>
                <bdi>{g.id}</bdi>
                {suppliers[g.seller].name}
                <strong>{t(g.stage)}</strong>
              </a>
            ))}
          {review.map((s, i) => (
            <a
              key={i}
              className="mk-row"
              href={market + (admin ? "/catalog" : "/products")}
            >
              {s.name}
              <strong>{t(s.status)}</strong>
            </a>
          ))}
          {!admin && (
            <a className="primary" href={market + "/products"}>
              {t("Add product or offer")}
            </a>
          )}
        </section>
        <section className="mk-panel stack">
          <h3>{t("Sales trend · sample week")}</h3>
          <h2>{money(sales.reduce((a, b) => a + b, 0))}</h2>
          <div className="mk-chart">
            {sales.map((value, i) => (
              <div key={i} title={money(value)}>
                <span style={{ height: (value / sales[6]) * 100 + "%" }} />
                <small>{i + 1}</small>
              </div>
            ))}
          </div>
          <a href={market + "/finance"} className="text-link">
            {t("View statement")}
          </a>
        </section>
      </div>
    </>
  );
}
function Fulfillment({ seller }: { seller?: number }) {
  const { data, update, page } = useMarket();
  const { t, money } = useLocale();
  const all = shipments(data, seller);
  const advance = (ids: string[], cancel = false) =>
    update((d) => {
      d.orders.forEach((o) =>
        o.deliveries.forEach((g) => {
          if (
            !ids.includes(o.id + "-" + (g.seller + 1)) ||
            (seller !== undefined && seller !== g.seller) ||
            ["Cancelled", "Delivered"].includes(g.stage)
          )
            return;
          g.stage = cancel
            ? "Cancelled"
            : g.stage === "Delayed"
              ? "Shipped"
              : stages[stages.indexOf(g.stage) + 1];
        }),
      );
    }, "Shipment preview updated");
  const returns = all.flatMap((g) =>
    g.lines.flatMap((l) => {
      const key = g.id.split("-").slice(0, 2).join("-") + "-" + keyOf(l.choice);
      if (!data.returns[key]) return [];
      return [
        {
          id: key,
          name: g.id,
          detail: t(catalog[l.choice.product].name),
          status: data.returns[key],
          view: (
            <>
              <p>{t("Evidence · Damaged packaging (sample)")}</p>
              <div className="mk-actions">
                {["Approved", "Disputed", "Rejected"].map((status) => (
                  <button
                    className="secondary"
                    key={status}
                    onClick={() =>
                      update((d) => {
                        d.returns[key] = status;
                        d.log.unshift({
                          action: status,
                          scope: suppliers[g.seller].name,
                          target: key,
                        });
                      })
                    }
                  >
                    {t(status)}
                  </button>
                ))}
              </div>
              {data.log
                .filter((a) => a.target === key)
                .map((a, i) => (
                  <small key={i}>{t(a.action)}</small>
                ))}
            </>
          ),
        },
      ];
    }),
  );
  return (
    <>
      {page === "orders" && (
        <Records
          title="Shipments"
          bulk={(ids) => advance(ids)}
          rows={all.map((g) => ({
            id: g.id,
            name: g.id,
            status: g.stage,
            detail:
              suppliers[g.seller].name +
              " · " +
              money(subtotal(g.lines) + g.fee),
            view: (
              <>
                {g.lines.map((l) => (
                  <div key={keyOf(l.choice)}>
                    {l.quantity} × {t(catalog[l.choice.product].name)} ·{" "}
                    <Variant choice={l.choice} />
                  </div>
                ))}
                {!["Delivered", "Cancelled"].includes(g.stage) && (
                  <div className="mk-actions">
                    <button className="primary" onClick={() => advance([g.id])}>
                      {t("Advance shipment")}
                    </button>
                    <button
                      className="secondary"
                      onClick={() => advance([g.id], true)}
                    >
                      {t("Cancel shipment")}
                    </button>
                  </div>
                )}
              </>
            ),
          }))}
        />
      )}
      {(seller === undefined || page === "returns") && (
        <Records title="Returns" rows={returns} />
      )}
    </>
  );
}
function Statements({ seller }: { seller?: number }) {
  const { data, page } = useMarket();
  const { t, money } = useLocale();
  const all = shipments(data, seller);
  return (
    <>
      <p>{t("Sample amounts only. No funds move.")}</p>
      <Records
        title={page === "reports" ? "Fulfillment" : "Collections & settlements"}
        rows={all.map((g) => ({
          id: g.id,
          name: g.id,
          detail: money(subtotal(g.lines)),
          status: g.stage,
          view: (
            <>
              <p>
                {t("Sample commission")} · {money(2500)}
              </p>
              {g.lines.map((l) => (
                <div key={keyOf(l.choice)}>
                  {l.quantity} × {t(catalog[l.choice.product].name)} ·{" "}
                  {money(l.price)}
                </div>
              ))}
            </>
          ),
        }))}
      />
    </>
  );
}
