import { useState } from "react";
import {
  ArrowUpRight,
  ChartNoAxesCombined,
  Box,
  Check,
  ChevronRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  GalleryHorizontal,
  MapPinned,
  BadgePercent,
  LayoutDashboard,
  LayoutGrid,
  Truck,
  Files,
  Package,
  PenLine,
  Plus,
  Search,
  Settings2,
  ShoppingBag,
  Store,
} from "lucide-react";
import { statuses, type Product, type Role } from "../../core/domain/shop";
import { Apps, Dialog, Language, Logo, Photo } from "../../core/ui/components";
import { useLocale } from "../../core/ui/locale";
import { useShop } from "../../core/ui/ShopProvider";
import { Appearance } from "../../core/ui/Appearance";
import { StorePages } from "./StorePages";
import { CategoryManager } from "./CategoryManager";
import { ChangeQueue } from "./ChangeQueue";
import { Accounting } from "./Accounting";
import { optionsFor } from "../../core/domain/options";
import { Promotions } from "./Promotions";
import { ProductEditor } from "./ProductEditor";
import "./workspace.css";
import type { ReactNode } from "react";

const icons = {
  Overview: LayoutDashboard,
  Products: Box,
  "Packages & offers": BadgePercent,
  "Delivery zones": MapPinned,
  Categories: LayoutGrid,
  Reviews: ClipboardCheck,
  Orders: ShoppingBag,
  Accounting: ChartNoAxesCombined,
  "Home banners": GalleryHorizontal,
  "Store pages": Files,
  Settings: Settings2,
};
export type Tab = keyof typeof icons;
export function Workspace({
  role,
  tabs,
  children,
}: {
  role: Role;
  tabs: Tab[];
  children?: (tab: Tab) => ReactNode;
}) {
  const { t, label, money } = useLocale();
  const { shop, send, clear, error } = useShop();
  const admin = role === "admin";
  const [tab, setTab] = useState<Tab>(tabs[0]);
  const [query, search] = useState("");
  const [owner, setOwner] = useState<Role | "all">(role);
  const [filter, select] = useState("All");
  const [edit, open] = useState<Product | "new" | null>(null);
  const [reject, review] = useState<Product | null>(null);
  const [note, write] = useState("");
  const close = () => {
    open(null);
    review(null);
    write("");
    if (error) clear();
  };
  const goto = (page: Tab, status = "All", source: Role | "all" = role) => {
    setOwner(source);
    setTab(page);
    select(status);
    search("");
  };
  const paused = !admin && !shop.settings.submissions;
  const products = shop.products.filter((p) => admin || p.owner === role);
  const count = (status: string) =>
    products.filter((p) => p.status === status).length;
  const pendingChanges = shop.proposals.filter((p) => !p.rejection).length;
  const overview = tab === "Overview";
  const reviews = tab === "Reviews";
  const showList = overview || reviews || tab === "Products";
  const status = reviews ? "Pending" : overview ? "All" : filter;
  const visible = products.filter(
    (p) =>
      (tab !== "Products" || owner === "all" || owner === p.owner) &&
      (status === "All" || p.status === status) &&
      [
        p.name,
        p.ar,
        p.id,
        p.brand,
        ...shop.categories
          .filter((c) => c.id === p.category)
          .flatMap((c) => [c.name, c.ar]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const metrics = [
    {
      title: "Total products",
      amount: products.length,
      icon: Package,
      filter: "All",
    },
    {
      title: "Published",
      amount: count("Published"),
      icon: Store,
      filter: "Published",
    },
    {
      title: "Pending review",
      amount: count("Pending") + (admin ? pendingChanges : 0),
      icon: ClipboardCheck,
      filter: "Pending",
    },
    {
      title: admin ? "Orders" : "Rejected",
      amount: admin ? shop.orders.length : count("Rejected"),
      icon: admin ? ShoppingBag : EyeOff,
      filter: "Rejected",
    },
  ];
  return (
    <div className="workspace">
      <aside>
        <Logo />
        <div className="identity inline">
          <span>{admin ? "SA" : "NS"}</span>
          <div>
            <strong>{admin ? t("Super admin") : "Nile Supply"}</strong>
            <small>{t(admin ? "Store management" : "Supplier")}</small>
          </div>
        </div>
        <a className="text-link" href="#/market">
          <Store size={19} />
          {t("Marketplace preview")}
        </a>
        <div className="tabs">
          {tabs.map((name) => {
            const Icon = icons[name];
            return (
              <button
                key={name}
                aria-current={tab === name ? "page" : undefined}
                onClick={() => goto(name)}
              >
                <Icon size={19} />
                {t(name)}
                {name === "Reviews" && (
                  <b>{count("Pending") + pendingChanges}</b>
                )}
              </button>
            );
          })}
        </div>
        <div className="switcher">
          <Apps />
        </div>
      </aside>
      <main className="office">
        <div className="between bar">
          <div className="inline">
            <span className="demo">{t("Demo store")}</span>
            <a href="/" className="inline">
              {t("View store")}
              <ArrowUpRight className="direction" size={16} />
            </a>
          </div>
          <div className="inline">
            <Appearance />
            <Language />
          </div>
        </div>
        <div key={tab} className="desk stack">
          <div className="between desk-title">
            <h1>
              {t(
                overview
                  ? admin
                    ? "Store overview"
                    : "Supplier overview"
                  : reviews
                    ? "Reviews"
                    : tab,
              )}
            </h1>
            {showList && !reviews && (
              <button
                className="primary"
                disabled={paused}
                onClick={() => open("new")}
              >
                <Plus size={18} />
                {t("Add product")}
              </button>
            )}
          </div>
          {!admin && showList && (
            <div className={paused ? "warning" : "info"}>
              {t(
                paused
                  ? "Supplier submissions are paused."
                  : shop.settings.review
                    ? "Products stay off the storefront until approved."
                    : "New submissions publish immediately.",
              )}
            </div>
          )}
          {overview && (
            <div className="metrics">
              {metrics.map(({ title, amount, icon: Icon, filter }) => (
                <button
                  key={title}
                  onClick={() =>
                    title === "Orders"
                      ? goto("Orders")
                      : admin && filter === "Pending"
                        ? goto("Reviews")
                        : goto("Products", filter, "all")
                  }
                >
                  <span className="between">
                    {t(title)}
                    <Icon size={20} />
                  </span>
                  <strong>{amount}</strong>
                </button>
              ))}
            </div>
          )}
          {!admin && (tab === "Categories" || tab === "Store pages") && (
            <div className={paused ? "warning" : "info"}>
              {t(
                paused
                  ? "Supplier submissions are paused."
                  : shop.settings.review
                    ? "Changes appear in the store after admin approval."
                    : "New submissions publish immediately.",
              )}
            </div>
          )}
          {reviews && <ChangeQueue role={role} />}
          {!admin && (tab === "Categories" || tab === "Store pages") && (
            <ChangeQueue
              role={role}
              kind={tab === "Categories" ? "category" : "page"}
            />
          )}
          {tab === "Packages & offers" ? (
            <Promotions role={role} edit={open} />
          ) : tab === "Categories" ? (
            <CategoryManager role={role} />
          ) : tab === "Store pages" || tab === "Home banners" ? (
            <StorePages
              key={tab}
              role={role}
              banners={tab === "Home banners"}
            />
          ) : tab === "Accounting" ? (
            <Accounting role={role} />
          ) : (
            children?.(tab)
          )}
          {reviews && <h2>{t("Product reviews")}</h2>}
          {showList && (
            <div className="panel listings">
              {admin && tab === "Products" && (
                <div
                  className="owner-tabs"
                  role="group"
                  aria-label={t("Product owner")}
                >
                  {(
                    [
                      ["admin", "My products", Store],
                      ["supplier", "Supplier products", Truck],
                      ["all", "All products", Box],
                    ] as const
                  ).map(([key, name, Icon]) => (
                    <button
                      key={key}
                      className="inline"
                      aria-pressed={owner === key}
                      onClick={() => {
                        setOwner(key);
                        select("All");
                        search("");
                      }}
                    >
                      <Icon size={17} />
                      {t(name)}
                      <span>
                        {key === "all"
                          ? products.length
                          : products.filter((p) => p.owner === key).length}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {overview ? (
                <div className="between">
                  <h3>{t("Recent products")}</h3>
                  <button
                    className="text-link"
                    onClick={() => goto("Products", "All", "all")}
                  >
                    {t("View all")}
                    <ChevronRight className="direction" size={17} />
                  </button>
                </div>
              ) : (
                <div className="between tools">
                  <label className="inline">
                    <Search size={18} />
                    <input
                      type="search"
                      aria-label={t("Search products")}
                      placeholder={t("Search products")}
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  {!reviews && (
                    <select
                      aria-label={t("Status")}
                      value={filter}
                      onChange={(e) => select(e.target.value)}
                    >
                      {["All", ...statuses].map((s) => (
                        <option value={s} key={s}>
                          {t(s)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
              <div className="record table-head">
                {["Product", "Price", "Stock", "Status", "Actions"].map((s) => (
                  <span key={s}>{t(s)}</span>
                ))}
              </div>
              {visible.slice(0, overview ? 6 : undefined).map((p) => {
                const pending = admin && p.status === "Pending";
                const blocked = admin
                  ? p.status === "Rejected"
                  : paused ||
                    p.status === "Hidden" ||
                    (p.status === "Pending" && !shop.settings.review);
                return (
                  <div className="record" key={p.id}>
                    <div className="inline item">
                      <Photo image={p.image} />
                      <div>
                        <strong>
                          <bdi>{label(p)}</bdi>
                        </strong>
                        <small>
                          <bdi>{p.id}</bdi> · <bdi>{p.brand}</bdi> ·{" "}
                          {admin && p.owner === "supplier" && "Nile Supply · "}
                          <bdi>
                            {label(
                              shop.categories.find((c) => c.id === p.category)!,
                            )}
                          </bdi>
                        </small>
                        {p.pack && (
                          <small>
                            {t("Pack of")} {p.pack.size} ·{" "}
                            <bdi>{money(p.pack.price)}</bdi>{" "}
                            {p.pack.original && (
                              <del>{money(p.pack.original)}</del>
                            )}
                          </small>
                        )}
                        {pending &&
                          optionsFor(p).map((g) => (
                            <small key={g.name}>
                              <strong>{t(g.name)}</strong>{" "}
                              {g.values.map((v) => t(v)).join(" / ")}
                            </small>
                          ))}
                        {p.note && (
                          <small className="reason">{t(p.note)}</small>
                        )}
                      </div>
                    </div>
                    <div>
                      <bdi>{money(p.price)}</bdi>
                      {p.original && (
                        <small>
                          <del>{money(p.original)}</del>
                        </small>
                      )}
                    </div>
                    <span>
                      {p.stock}
                      <span className="mobile"> {t("in stock")}</span>
                    </span>
                    <span className={"pill " + p.status}>{t(p.status)}</span>
                    <div className="inline operations">
                      {pending ? (
                        <>
                          <button
                            className="primary"
                            onClick={() =>
                              send(
                                { type: "review", target: p, approve: true },
                                "Product approved",
                              )
                            }
                          >
                            <Check size={16} />
                            {t("Approve")}
                          </button>
                          <button className="reject" onClick={() => review(p)}>
                            {t("Reject")}
                          </button>
                        </>
                      ) : blocked ? (
                        "—"
                      ) : (
                        <>
                          <button className="inline" onClick={() => open(p)}>
                            <PenLine size={16} />
                            {t("Edit")}
                          </button>
                          {admin && (
                            <button
                              className="inline"
                              onClick={() =>
                                send(
                                  { type: "visibility", target: p },
                                  "Product saved",
                                )
                              }
                            >
                              {p.status === "Hidden" ? (
                                <Eye size={16} />
                              ) : (
                                <EyeOff size={16} />
                              )}
                              {t(p.status === "Hidden" ? "Show" : "Hide")}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
              {!visible.length && (
                <p className="muted">
                  {t(
                    reviews && !query
                      ? "No products waiting for review."
                      : "No products found.",
                  )}
                </p>
              )}
            </div>
          )}
        </div>
      </main>
      {edit && (
        <ProductEditor
          pricing={tab === "Packages & offers"}
          product={edit === "new" ? undefined : edit}
          role={role}
          close={close}
          onCreated={() => {
            if (tab === "Products") goto("Products");
          }}
        />
      )}
      {reject && (
        <Dialog title={t("Reject product")} close={close}>
          <strong>{label(reject)}</strong>
          <label className="stack">
            {t("Feedback for supplier")}
            <textarea
              rows={3}
              value={note}
              maxLength={300}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={!note.trim()}
            onClick={() => {
              if (
                send(
                  { type: "review", target: reject, approve: false, note },
                  "Product rejected",
                )
              )
                close();
            }}
          >
            {t("Reject product")}
          </button>
        </Dialog>
      )}
    </div>
  );
}
