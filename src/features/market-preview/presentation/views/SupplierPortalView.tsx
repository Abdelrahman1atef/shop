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
  useMarket,
  market,
  Selector,
  Variant,
} from "../widgets/market";
import { useLocale } from "../../../../core/i18n/index";
import { MarketDesk } from "../sections/MarketDeskSection";
import { Records } from "../widgets/Records";

export function SupplierPortalView() {
  return (
    <MarketDesk>
      {(page, seller) =>
        page === "store" || page === "delivery" ? (
          <Profile seller={seller} />
        ) : page === "customers" || page === "support" ? (
          <Resources seller={seller} />
        ) : (
          <Products seller={seller} />
        )
      }
    </MarketDesk>
  );
}
function Resources({ seller }: { seller: number }) {
  const { data, page } = useMarket();
  const { t } = useLocale();
  return page === "customers" ? (
    <Records
      title="Customers"
      rows={data.orders
        .filter((o) => o.deliveries.some((g) => g.seller === seller))
        .map((o) => ({
          id: o.id,
          name: "Dr S.",
          detail: o.id,
          status: o.deliveries.find((g) => g.seller === seller)!.stage,
        }))}
    />
  ) : (
    <Records
      title="Support"
      rows={["Marketplace announcement", "Feedback", "Support ticket"].map(
        (name, i) => ({
          id: String(i),
          name: t(name),
          detail: suppliers[seller].name,
          status: i ? "Pending" : "New",
          view: t("Check the delivery areas in your profile."),
        }),
      )}
    />
  );
}
function Profile({ seller }: { seller: number }) {
  const { data, update } = useMarket();
  const { t } = useLocale();
  const profile = data.profiles[seller];
  const name = suppliers[seller].name;
  const status = data.applications[name];
  return (
    <>
      <section className="mk-panel stack">
        <div className="between">
          <h2>{t("Supplier onboarding")}</h2>
          {status && <Badge status={status} />}
        </div>
        <p>
          {name} · {t("Business registration")} · {t("Tax document")} ·{" "}
          {t("Device documentation")}
        </p>
        {data.feedback[name] && <p>{data.feedback[name]}</p>}
        {(!status || status === "Rejected") && (
          <button
            className="secondary"
            onClick={() =>
              update((d) => {
                d.applications[name] = "Pending";
                delete d.feedback[name];
              }, "Submitted for review")
            }
          >
            {t("Submit sample documents")}
          </button>
        )}
      </section>
      <form
        className="mk-panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          update((d) => {
            d.profiles[seller] = {
              area:
                form.get("area") === t(profile.area)
                  ? profile.area
                  : String(form.get("area")),
              policy:
                form.get("policy") === t(profile.policy)
                  ? profile.policy
                  : String(form.get("policy")),
              description:
                form.get("description") === t(profile.description)
                  ? profile.description
                  : String(form.get("description")),
              cover: Number(form.get("cover")),
              fee: Math.round(Number(form.get("fee")) * 100),
              days: Number(form.get("days")),
            };
          }, "Storefront preview saved");
        }}
      >
        <h2>{suppliers[seller].name}</h2>
        {(["description", "area", "policy"] as const).map((field, i) => (
          <label key={field} className="stack">
            {t(["Description", "Coverage", "Return policy"][i])}
            <input
              name={field}
              required
              maxLength={160}
              defaultValue={t(profile[field])}
            />
          </label>
        ))}
        <div className="mk-actions">
          <label>
            {t("Delivery (EGP)")}{" "}
            <input
              name="fee"
              type="number"
              min={0}
              max="9999.99"
              step=".01"
              required
              defaultValue={profile.fee / 100}
            />
          </label>
          <label>
            {t("Delivery days")}{" "}
            <input
              name="days"
              type="number"
              min={1}
              max={30}
              required
              defaultValue={profile.days}
            />
          </label>
          <label>
            {t("Cover")}{" "}
            <select name="cover" defaultValue={profile.cover}>
              {["Ocean", "Teal", "Iris"].map((v, i) => (
                <option value={i} key={i}>
                  {t(v)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button className="primary">{t("Save")}</button>
      </form>
    </>
  );
}
function Products({ seller }: { seller: number }) {
  const { data, param, page } = useMarket();
  const { t, money } = useLocale();
  const [q, search] = useState("");
  const [c, select] = useState<Choice>(() => ({
    ...(parseChoice(param) ?? defaultChoice()),
    seller,
  }));
  const [create, set] = useState(false);
  const matches = catalog.filter((p) =>
    [p.name, t(p.name), p.gtin, p.ref, p.brand]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase().trim()),
  );
  const keys = new Set([
    ...catalog.map((p) => keyOf(defaultChoice(p.id, seller))),
    ...Object.keys(data.offers).filter(
      (k) => parseChoice(k)?.seller === seller,
    ),
  ]);
  return (
    <>
      {page === "products" && (
        <div className="mk-panel stack">
          <h2>{t("Match an existing product")}</h2>
          <input
            aria-label={t("Name, barcode or manufacturer reference")}
            placeholder={t("Name, barcode or manufacturer reference")}
            value={q}
            onChange={(e) => search(e.target.value)}
          />
          <div className="mk-actions">
            {matches.map((p) => (
              <button
                className="secondary"
                aria-pressed={!create && c.product === p.id}
                key={p.id}
                onClick={() => {
                  set(false);
                  select(defaultChoice(p.id, seller));
                }}
              >
                {t(p.name)}
              </button>
            ))}
            <button className="primary" onClick={() => set(true)}>
              {t("Submit new product")}
            </button>
          </div>
        </div>
      )}
      {create ? (
        <Submission seller={seller} />
      ) : (
        <div className="mk-panel stack">
          <h2>
            {t(catalog[c.product].name)} · {suppliers[seller].name}
          </h2>
          <Selector choice={c} change={select} />
          <Editor key={keyOf(c)} choice={c} />
        </div>
      )}
      <Records
        title="My listings"
        rows={Array.from(keys).map((id) => {
          const choice = parseChoice(id)!,
            o = quote(data, choice);
          return {
            id,
            name: t(catalog[choice.product].name),
            detail: o.sku + " · " + money(o.price) + " · " + o.stock,
            status:
              o.stock === 0
                ? "Out of stock"
                : o.stock < 5
                  ? "Low stock"
                  : "In stock",
            view: (
              <>
                <Variant choice={choice} />
                <p>
                  {o.batch} · {o.expiry} · {t(o.warehouse)}
                </p>
                <a className="primary" href={market + "/" + page + "/" + id}>
                  {t("Edit offer")}
                </a>
              </>
            ),
          };
        })}
      />
      <Records
        title="Approval history"
        rows={data.submissions.flatMap((s, i) =>
          s.seller === seller
            ? [
                {
                  id: String(data.submissions.length - i),
                  name: s.name,
                  detail: s.ref,
                  status: s.status,
                  view: (
                    <p>
                      {t(s.note)} · {s.spec}
                    </p>
                  ),
                },
              ]
            : [],
        )}
      />
    </>
  );
}
function Editor({ choice }: { choice: Choice }) {
  const { data, update } = useMarket();
  const { t } = useLocale();
  const o = quote(data, choice);
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const text = (key: string) => String(fields.get(key)).trim();
        update((d) => {
          d.offers[keyOf(choice)] = {
            sku: text("sku"),
            warehouse: text("warehouse"),
            expiry: text("expiry"),
            batch: text("batch"),
            stock: +text("stock"),
            price: Math.round(+text("price") * 100),
            discount: +text("discount"),
          };
        }, "Offer preview saved");
      }}
    >
      <div className="mk-fields">
        <label>
          {t("Supplier SKU")}
          <input required name="sku" maxLength={50} defaultValue={o.sku} />
        </label>
        <label>
          {t("Price (EGP)")}
          <input
            required
            type="number"
            name="price"
            step=".01"
            min=".01"
            max="999999.99"
            defaultValue={o.regular / 100}
          />
        </label>
        <label>
          {t("Discount %")}
          <input
            required
            type="number"
            name="discount"
            min="0"
            max="90"
            defaultValue={o.discount}
          />
        </label>
        <label>
          {t("Quantity")}
          <input
            required
            name="stock"
            type="number"
            min="0"
            max="999"
            defaultValue={o.stock}
          />
        </label>
        <label>
          {t("Warehouse")}
          <input required name="warehouse" defaultValue={t(o.warehouse)} />
        </label>
        <label>
          {t("Batch number")}
          <input required name="batch" defaultValue={o.batch} />
        </label>
        <label>
          {t("Expiry date")}
          <input required type="date" name="expiry" defaultValue={o.expiry} />
        </label>
      </div>
      <button className="primary">{t("Save offer")}</button>
    </form>
  );
}
function Submission({ seller }: { seller: number }) {
  const { update, data } = useMarket();
  const { t } = useLocale();
  const fields = {
    name: "Product name",
    brand: "Brand",
    ref: "Manufacturer reference",
    gtin: "GTIN",
    category: "Category",
    spec: "Specifications",
    document: "Device document reference",
  };
  return (
    <form
      className="mk-panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const get = (field: string) => String(form.get(field)).trim();
        if (
          update((d) => {
            delete d.drafts[seller];
            d.submissions.unshift({
              seller,
              name: get("name"),
              brand: get("brand"),
              ref: get("ref"),
              gtin: get("gtin"),
              category: get("category"),
              spec: get("spec"),
              document: get("document"),
              note: "",
              status: "Pending",
            });
          }, "Submitted for review")
        )
          e.currentTarget.reset();
      }}
    >
      <div className="mk-fields">
        {Object.entries(fields).map(([name, label]) => (
          <label key={name}>
            {t(label)}
            <input
              name={name}
              defaultValue={data.drafts[seller]?.[name]}
              maxLength={140}
              required
              pattern={name === "gtin" ? "[0-9]{8,14}" : ".*\\S.*"}
            />
          </label>
        ))}
      </div>
      <button
        type="button"
        className="secondary"
        onClick={(e) => {
          const form = new FormData(e.currentTarget.form!);
          update((d) => {
            d.drafts[seller] = Object.fromEntries(
              Object.keys(fields).map((k) => [k, String(form.get(k))]),
            );
          }, "Draft saved");
        }}
      >
        {t("Save draft")}
      </button>
      <button className="primary">{t("Submit for review")}</button>
    </form>
  );
}
