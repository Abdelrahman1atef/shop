import { DeliveryManager } from "./DeliveryManager";
import { accents } from "../../core/domain/content";
import { useState } from "react";
import { stages, type Order } from "../../core/domain/shop";
import { Workspace } from "../../management/features/Workspace";
import { Orders } from "../../core/ui/Orders";
import { Dialog } from "../../core/ui/components";
import { useShop } from "../../core/ui/ShopProvider";
import { useLocale } from "../../core/ui/locale";

function Settings() {
  const { shop, send, clear } = useShop();
  const { t } = useLocale();
  const [reset, confirm] = useState(false);
  const close = () => {
    confirm(false);
    clear();
  };
  return (
    <div className="panel stack">
      <div className="stack setting">
        <strong>{t("Store accent color")}</strong>
        <div className="order-filters inline accent-picker">
          {accents.map((value) => (
            <button
              className="inline"
              key={value}
              data-accent={value}
              aria-pressed={shop.accent === value}
              onClick={() =>
                send({ type: "accent", value }, "Settings updated")
              }
            >
              {t(value)}
            </button>
          ))}
        </div>
      </div>
      {(["submissions", "review"] as const).map((key) => {
        const title = t(
          key === "submissions"
            ? "Allow supplier submissions"
            : "Require admin approval",
        );
        const enabled = shop.settings[key];
        return (
          <div className="between setting" key={key}>
            <div>
              <strong>{title}</strong>
              <p className="muted">
                {t(
                  key === "submissions"
                    ? "Pausing blocks new submissions and supplier edits. Published products remain on sale."
                    : "Applies to products, categories and store content. When off, new submissions publish immediately. Pending changes still need a decision.",
                )}
              </p>
            </div>
            <button
              className="switch"
              role="switch"
              aria-label={title}
              aria-checked={enabled}
              onClick={() =>
                send(
                  { type: "setting", key, value: !enabled },
                  "Settings updated",
                )
              }
            />
          </div>
        );
      })}
      <button className="secondary" onClick={() => confirm(true)}>
        {t("Reset demo data")}
      </button>
      {reset && (
        <Dialog title={t("Reset demo data")} close={close}>
          <p>
            {t(
              "Replace all local products, orders, pages, settings and cart changes with the original samples?",
            )}
          </p>
          <button
            className="primary"
            onClick={() => {
              if (send("reset")) close();
            }}
          >
            {t("Reset all three apps")}
          </button>
        </Dialog>
      )}
    </div>
  );
}
function OrderBoard() {
  const { shop } = useShop();
  const { t } = useLocale();
  const [stage, choose] = useState<"All" | Order["stage"]>("All");
  const [search, filter] = useState("");
  const query = search.trim().replace(/^#/, "").toLowerCase();
  const visible = shop.orders
    .filter((o) =>
      [
        o.id,
        o.delivery?.recipient,
        o.delivery?.phone,
        ...o.items.flatMap((i) => [i.name, i.ar]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    )
    .filter((o) => stage === "All" || o.stage === stage);
  return (
    <div className="order-board stack">
      <input
        type="search"
        value={search}
        onChange={(e) => filter(e.target.value)}
        aria-label={t("Search orders")}
        placeholder={t("Search orders")}
      />
      <div className="order-filters inline">
        {(["All", ...stages] as const).map((s) => (
          <button key={s} aria-pressed={stage === s} onClick={() => choose(s)}>
            {t(s)}{" "}
            <span>
              {s === "All"
                ? shop.orders.length
                : shop.orders.filter((o) => o.stage === s).length}
            </span>
          </button>
        ))}
      </div>
      {visible.length ? (
        <Orders orders={visible} manage />
      ) : (
        <p className="panel muted">{t("No orders at this stage.")}</p>
      )}
    </div>
  );
}
export function Admin() {
  return (
    <Workspace
      role="admin"
      tabs={[
        "Overview",
        "Products",
        "Packages & offers",
        "Categories",
        "Reviews",
        "Orders",
        "Delivery zones",
        "Accounting",
        "Home banners",
        "Store pages",
        "Settings",
      ]}
    >
      {(tab) =>
        tab === "Delivery zones" ? (
          <DeliveryManager />
        ) : tab === "Settings" ? (
          <Settings />
        ) : tab === "Orders" ? (
          <OrderBoard />
        ) : null
      }
    </Workspace>
  );
}
