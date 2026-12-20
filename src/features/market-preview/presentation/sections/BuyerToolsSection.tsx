import { useState } from "react";
import {
  catalog,
  defaultChoice,
  keyOf,
  parseChoice,
  quote,
  suppliers,
  type Choice,
} from "../../data/model/responses/market_preview";
import {
  Badge,
  choiceLink,
  market,
  useMarket,
  Variant,
} from "../widgets/market";
import { useLocale } from "../../../../core/i18n/index";
import { AddLine } from "./MarketPurchasesSection";
import { Directory } from "./DirectorySection";

function Compare() {
  const { param, data } = useMarket();
  const { t, money } = useLocale();
  const [only, filter] = useState(false);
  const first = parseChoice(param) ?? defaultChoice();
  const [second, set] = useState(first.product === 5 ? 0 : 5);
  const choices = [first, defaultChoice(second)];
  const rows = [
    "Specifications",
    "Package",
    "Price",
    "Unit price",
    "Supplier",
    "Delivered price",
  ];
  const cells = choices.map((c) => {
    const p = catalog[c.product],
      o = quote(data, c);
    return [
      t(p.spec),
      t(p.formats[c.format]) + " × " + (c.pack ? p.pack : 1),
      money(o.price),
      money(Math.round(o.price / (c.pack ? p.pack : 1))),
      suppliers[c.seller].name,
      o.stock ? money(o.total) : t("Out of stock"),
    ];
  });
  return (
    <>
      <div className="between">
        <h1>{t("Compare")}</h1>
        <label>
          <input
            type="checkbox"
            checked={only}
            onChange={() => filter(!only)}
          />{" "}
          {t("Show differences")}
        </label>
      </div>
      <select
        aria-label={t("Compare")}
        value={second}
        onChange={(e) => set(+e.target.value)}
      >
        {catalog
          .filter((p) => p.id !== first.product)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {t(p.name)}
            </option>
          ))}
      </select>
      <div className="mk-scroll">
        <table>
          <thead>
            <tr>
              <th>{t("Product")}</th>
              {choices.map((c) => (
                <th key={c.product}>
                  <a className="text-link" href={choiceLink(c)}>
                    {t(catalog[c.product].name)} · <Variant choice={c} />
                  </a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) =>
              only && cells[0][i] === cells[1][i] ? null : (
                <tr key={row}>
                  <th>{t(row)}</th>
                  {cells.map((values, j) => (
                    <td key={j}>{values[i]}</td>
                  ))}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
function Saved() {
  const { data, update } = useMarket();
  const { t, money } = useLocale();
  const keys = [
    ...new Set([
      ...data.saved.map(keyOf),
      ...Object.keys(data.alerts),
      ...Object.keys(data.reminders),
    ]),
  ];
  return (
    <>
      <h1>{t("Saved items")}</h1>
      <div className="mk-actions">
        {data.favorites.map((i) => (
          <a className="secondary" key={i} href={market + "/suppliers/" + i}>
            ★ {suppliers[i].name}
          </a>
        ))}
      </div>
      {!keys.length && <p>{t("No products found.")}</p>}
      {keys.map((key) => {
        const c = parseChoice(key);
        if (!c) return null;
        const price = quote(data, c).price,
          alert = data.alerts[key],
          reminder = data.reminders[key];
        const previous = data.orders
          .flatMap((o) => o.deliveries.flatMap((g) => g.lines))
          .find((l) => keyOf(l.choice) === key);
        return (
          <div key={key} className="mk-panel stack">
            <a className="text-link" href={choiceLink(c)}>
              {t(catalog[c.product].name)} · <Variant choice={c} /> ·{" "}
              {suppliers[c.seller].name}
            </a>
            <div className="mk-actions">
              {previous && <del>{money(previous.price)}</del>}
              {money(price)}{" "}
              {alert && (
                <strong>
                  {t("Target price (EGP)")} · {money(alert)}{" "}
                  {price <= alert ? "✓" : ""}
                </strong>
              )}
            </div>
            <div className="mk-actions">
              <label>
                {t("Restock reminder")}{" "}
                <select
                  value={reminder ?? ""}
                  onChange={(e) =>
                    update((d) => {
                      d.reminders[key] = e.target.value;
                    })
                  }
                >
                  <option value="">{t("Off")}</option>
                  {["7", "14", "30", "60"].map((v) => (
                    <option key={v} value={v}>
                      {v} {t("days")}
                    </option>
                  ))}
                  <option value="paused">{t("Paused")}</option>
                  <option value="later">{t("Snoozed for one week")}</option>
                </select>
              </label>
              <button
                className="secondary"
                onClick={() =>
                  update((d) => {
                    d.reminders[key] = "later";
                  })
                }
              >
                {t("Snooze")}
              </button>
              <button
                className="secondary"
                onClick={() =>
                  update((d) => {
                    d.reminders[key] = "paused";
                  })
                }
              >
                {t("Pause")}
              </button>
              <button
                onClick={() =>
                  update((d) => {
                    delete d.alerts[key];
                    delete d.reminders[key];
                    d.saved = d.saved.filter((v) => keyOf(v) !== key);
                  })
                }
              >
                {t("Remove")}
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}
const kits: Record<string, number[]> = {
  Restorative: [0, 1, 5],
  Endodontics: [2, 1, 4],
  Orthodontics: [3, 1, 4],
};
const years: Record<string, number[]> = {
  "Year 1 · Starter kit": [1, 3, 4],
  "Year 3 · Semester 2": [0, 2, 5],
};
function Lists() {
  const { data, page, update } = useMarket();
  const { t, money } = useLocale();
  const clinic = page === "clinic";
  const options = clinic ? null : page === "kits" ? kits : years;
  const names = Object.keys(options ?? data.lists).filter((k) =>
    clinic ? !Object.hasOwn(kits, k) && !Object.hasOwn(years, k) : true,
  );
  const [name, pick] = useState(names[0]);
  const items =
    data.lists[name] ?? options?.[name]?.map((id) => defaultChoice(id)) ?? [];
  const save = (list: Choice[]) =>
    update((d) => {
      d.lists[name] = list;
      delete d.requests[name];
    });
  return (
    <>
      <h1>
        {t(
          clinic
            ? "My clinic"
            : page === "kits"
              ? "Procedure kits"
              : "Student corner",
        )}
      </h1>
      <div className="mk-actions">
        {names.map((n) => (
          <button
            key={n}
            className="secondary"
            aria-pressed={name === n}
            onClick={() => pick(n)}
          >
            {t(n)}
          </button>
        ))}
      </div>
      <div className="mk-panel stack">
        {items.map((c, i) => {
          const o = quote(data, c);
          return (
            <div className="mk-row" key={keyOf(c)}>
              <a className="text-link" href={choiceLink(c)}>
                {t(catalog[c.product].name)} · <Variant choice={c} />
              </a>
              <strong>{o.stock ? money(o.price) : t("Out of stock")}</strong>
              <AddLine choice={c} />
              <button onClick={() => save(items.filter((_, j) => j !== i))}>
                {t("Remove")}
              </button>
            </div>
          );
        })}
        <div className="mk-actions">
          <select
            aria-label={t("Add product")}
            value=""
            onChange={(e) => save([...items, defaultChoice(+e.target.value)])}
          >
            <option value="" disabled>
              {t("Add product")}
            </option>
            {catalog
              .filter((p) => !items.some((c) => c.product === p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {t(p.name)}
                </option>
              ))}
          </select>
          {clinic && (
            <>
              {data.requests[name] && <Badge status={data.requests[name]} />}
              {data.requests[name] === "Pending" ? (
                ["Approved", "Rejected"].map((s) => (
                  <button
                    key={s}
                    className="secondary"
                    onClick={() =>
                      update((d) => {
                        d.requests[name] = s;
                      })
                    }
                  >
                    {t(s === "Approved" ? "Approve" : "Reject")}
                  </button>
                ))
              ) : (
                <button
                  className="primary"
                  disabled={!items.length}
                  onClick={() =>
                    update((d) => {
                      d.requests[name] = "Pending";
                    })
                  }
                >
                  {t("Request approval")}
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {clinic && <Directory organization="Pearl Clinic" />}
    </>
  );
}
export function BuyerTools() {
  const { page } = useMarket();
  const { t } = useLocale();
  const [redeem, set] = useState(false);
  if (page === "compare") return <Compare />;
  if (page === "saved") return <Saved />;
  if (["clinic", "kits", "student"].includes(page)) return <Lists />;
  if (page === "learn")
    return (
      <>
        <h1>{t("Learning center")}</h1>
        {[
          "Product demo · Shade selection",
          "Manufacturer guide · File labels",
          "Webinar · Clinic purchasing",
          "Workshop · Dental models",
        ].map((name, i) => (
          <details key={name} className="mk-panel">
            <summary>{t(name)}</summary>
            <p>{i < 2 ? t(catalog[i * 2].spec) : "24 Dec · 14:00 EET"}</p>
            <a className="text-link" href={choiceLink(defaultChoice(i))}>
              {t("Product details")}
            </a>
          </details>
        ))}
      </>
    );
  return (
    <>
      <h1>{t("Individual buyer")} · Dr Salma</h1>
      <div className="mk-panel stack">
        <h2>
          {t("Loyalty points")} · {redeem ? 320 : 820}
        </h2>
        <p>
          K-2048 · +120 {t("Pending")} / K-2047 · +80 {t("Approved")}
        </p>
        <button
          className="secondary"
          aria-pressed={redeem}
          onClick={() => set(!redeem)}
        >
          {t("Preview redeeming 500 points")}
        </button>
      </div>
      <a className="text-link" href={market + "/clinic"}>
        Pearl Clinic · {t("My clinic")}
      </a>
    </>
  );
}
