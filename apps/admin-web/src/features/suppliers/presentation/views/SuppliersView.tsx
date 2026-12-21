import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { PenLine, PlayCircle, Search, PauseCircle, Truck, Undo2 } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import {
  Button,
  Card,
  Field,
  Select,
  StatePanel,
  Toolbar,
  ToolbarField,
} from "@shop/core/ui";
import { WorkspaceTitle } from "@shop/shared/presentation/widgets/WorkspaceTitle";
import {
  Pagination,
  usePageSize,
} from "@shop/shared/presentation/widgets/Pagination";
import { Dialog } from "@shop/shared/presentation/widgets/AppDialog";
import { parsePrice, type Role } from "@shop/shared/domain/shop";
import { supplierReport } from "@shop/shared/domain/sales";
import {
  returnPolicyFor,
  supplierSchema,
  type Supplier,
  type SupplierStatus,
} from "@shop/shared/domain/suppliers";
import { useShop } from "@shop/shared/state/use_shop";
import "../styles/suppliers.css";

/**
 * The supplier registry, and the commercial promises each supplier makes: how long it takes to
 * prepare an order, how long a buyer has to return something, and the words that go with that
 * window. They are stored on the supplier, shown on the product page and enforced by the return
 * command, so they are edited here rather than typed into a page.
 *
 * Management sits on the same records: what each supplier lists, what it has sold, and whether
 * the shop is taking its orders at all. Suspending is not deleting — the supplier, its terms and
 * its history stay, and its published offers come off the shelf until it is resumed.
 */
export function SuppliersView({ role }: { role: Role }) {
  const { shop } = useShop();
  const { t, label, money, number, rtl } = useLocale();
  const [editing, edit] = useState<Supplier | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<SupplierStatus | "all">("all");
  // The roster is a hundred records deep, so it pages like every other list in the workspace.
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = usePageSize("suppliers", 25);
  const suppliers = shop.suppliers ?? [];
  // One pass per supplier over the orders, so the roster and the accounting cannot disagree.
  const reports = useMemo(
    () => new Map(suppliers.map((row) => [row.id, supplierReport(shop, row.id)])),
    [shop, suppliers],
  );
  // How many products this supplier lists, counted once per product however many offers it has.
  const listings = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of shop.products) {
      for (const supplier of new Set(
        (product.offers ?? []).map((offer) => offer.supplier),
      )) {
        counts.set(supplier, (counts.get(supplier) ?? 0) + 1);
      }
    }
    return counts;
  }, [shop.products]);
  const needle = query.trim().toLowerCase();
  const shown = suppliers.filter(
    (supplier) =>
      (status === "all" || supplier.status === status) &&
      (!needle ||
        supplier.name.toLowerCase().includes(needle) ||
        supplier.ar.toLowerCase().includes(needle) ||
        supplier.area.toLowerCase().includes(needle)),
  );
  const narrowed = Boolean(needle) || status !== "all";
  // A filter that shrinks the roster under the reader lands on a real page, not a blank one.
  const lastPage = Math.max(0, Math.ceil(shown.length / pageSize) - 1);
  const current = Math.min(page, lastPage);
  const visible = shown.slice(current * pageSize, current * pageSize + pageSize);
  return (
    <>
      <WorkspaceTitle title={t("Suppliers")}>
        <small className="muted">
          {t("{{count}} suppliers", { count: number(suppliers.length) })}
        </small>
      </WorkspaceTitle>
      <Card className="stack">
        <p className="muted">
          {t(
            "Each supplier prepares its own orders and sets its own return window. A buyer sees both on the product page, and the return window is what the return command enforces.",
          )}
        </p>
        <Toolbar label={t("Search and filter suppliers")} flush>
          <ToolbarField label={t("Search")} wide>
            <span className="search-field">
              <Search size={18} aria-hidden />
              <input
                type="search"
                aria-label={t("Search suppliers")}
                placeholder={t("Search by name or area")}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(0);
                }}
              />
            </span>
          </ToolbarField>
          <ToolbarField label={t("Status")}>
            <Select
              label={t("Status")}
              value={status}
              onChange={(value) => {
                setStatus(value as SupplierStatus | "all");
                setPage(0);
              }}
              options={[
                { value: "all", label: t("All") },
                { value: "active", label: t("Active") },
                { value: "suspended", label: t("Suspended") },
              ]}
            />
          </ToolbarField>
        </Toolbar>
        {shown.length ? (
          <div className="grid supplier-cards">
            {visible.map((supplier) => {
              const report = reports.get(supplier.id);
              const suspended = supplier.status === "suspended";
              return (
                <Card
                  as="article"
                  size="compact"
                  className={"supplier-card stack" + (suspended ? " supplier-card--suspended" : "")}
                  key={supplier.id}
                >
                  {/* The whole row opens the terms editor; a thumb aims at a card, not a button. */}
                  <button
                    type="button"
                    className="supplier-open"
                    aria-label={t("Edit terms") + " · " + label(supplier)}
                    onClick={() => edit(supplier)}
                  />
                  <div className="between">
                    <div className="inline">
                      <span className="badge">{supplier.initials}</span>
                      <div>
                        <strong>
                          <bdi>{label(supplier)}</bdi>
                        </strong>
                        <small>
                          <bdi>{supplier.area}</bdi>
                        </small>
                      </div>
                    </div>
                    <span
                      className={"pill " + (suspended ? "Rejected" : "Published")}
                    >
                      {t(suspended ? "Suspended" : "Active")}
                    </span>
                  </div>
                  <dl className="supplier-facts">
                    <div>
                      <dt>{t("Products")}</dt>
                      <dd>{number(listings.get(supplier.id) ?? 0)}</dd>
                    </div>
                    <div>
                      <dt>{t("Orders")}</dt>
                      <dd>{number(report?.orders.length ?? 0)}</dd>
                    </div>
                    <div>
                      <dt>{t("Revenue")}</dt>
                      <dd>
                        <bdi>{money(report?.gross ?? 0)}</bdi>
                      </dd>
                    </div>
                  </dl>
                  <ul className="stack supplier-terms">
                    <li className="inline">
                      <Truck size={17} />
                      {t("Prepares in")} {number(supplier.prepDays)}{" "}
                      {t(supplier.prepDays === 1 ? "working day" : "working days")}
                    </li>
                    <li className="inline">
                      <Undo2 size={17} />
                      {t("Returns within")} {number(supplier.returnWindowDays)}{" "}
                      {t(supplier.returnWindowDays === 1 ? "day" : "days")}
                    </li>
                    {/* One sentence, in the language the reader is reading. The other
                        language is a field in the terms editor, which is where someone goes
                        to change it; two unlabelled sentences in two scripts read as a
                        mistake on a card. */}
                    <li
                      className="muted"
                      lang={rtl ? "ar" : "en"}
                      dir={rtl ? "rtl" : "ltr"}
                    >
                      {returnPolicyFor(supplier, rtl ? "ar" : "en")}
                    </li>
                    <li className="muted">
                      {supplier.fee === undefined
                        ? t("Zone delivery fee")
                        : t("Delivery fee") + " " + money(supplier.fee)}
                    </li>
                  </ul>
                  {role === "admin" && (
                    <div className="inline supplier-card__actions">
                      <Button variant="secondary" size="sm" onClick={() => edit(supplier)}>
                        <PenLine size={16} />
                        {t("Edit terms")}
                      </Button>
                      <SupplierStatusButton supplier={supplier} />
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        ) : (
          <StatePanel
            tone="empty"
            title={
              narrowed
                ? t("No suppliers match this search.")
                : t("No suppliers registered.")
            }
            detail={
              narrowed
                ? t("Clear the search to see every supplier again.")
                : t("Suppliers are registered with the marketplace; this screen manages them.")
            }
            action={
              narrowed
                ? {
                    label: t("Clear search"),
                    onClick: () => {
                      setQuery("");
                      setStatus("all");
                    },
                  }
                : undefined
            }
          />
        )}
        {shown.length > 0 && (
          <Pagination
            page={current}
            pageSize={pageSize}
            total={shown.length}
            onPage={setPage}
            onPageSize={(size) => {
              setPageSize(size);
              setPage(0);
            }}
            label={t("Supplier pages")}
          />
        )}
      </Card>
      {editing && <SupplierEditor supplier={editing} close={() => edit(null)} />}
    </>
  );
}

/** Suspends or resumes one supplier, with the catalogue consequence written beside it. */
function SupplierStatusButton({ supplier }: { supplier: Supplier }) {
  const { t } = useLocale();
  const { send } = useShop();
  const suspended = supplier.status === "suspended";
  return (
    <Button
      variant={suspended ? "secondary" : "danger"}
      size="sm"
      onClick={() =>
        send(
          {
            type: "supplierStatus",
            role: "admin",
            supplier: supplier.id,
            status: suspended ? "active" : "suspended",
          },
          suspended ? "Supplier resumed" : "Supplier suspended",
        )
      }
    >
      {suspended ? <PlayCircle size={16} /> : <PauseCircle size={16} />}
      {t(suspended ? "Resume" : "Suspend")}
    </Button>
  );
}

type Fields = {
  name: string;
  ar: string;
  area: string;
  policy: string;
  fee: string;
  prepDays: number;
  returnWindowDays: number;
  returnPolicy: string;
  returnPolicyAr: string;
};

function SupplierEditor({
  supplier,
  close,
}: {
  supplier: Supplier;
  close: () => void;
}) {
  const { send } = useShop();
  const { t } = useLocale();
  const {
    register,
    handleSubmit,
    watch,
    formState: { isSubmitting },
  } = useForm<Fields>({
    defaultValues: {
      name: supplier.name,
      ar: supplier.ar,
      area: supplier.area,
      policy: supplier.policy,
      fee: supplier.fee === undefined ? "" : String(supplier.fee / 100),
      prepDays: supplier.prepDays,
      returnWindowDays: supplier.returnWindowDays,
      returnPolicy: supplier.returnPolicy,
      returnPolicyAr: supplier.returnPolicyAr,
    },
  });
  const fee = watch("fee").trim();
  const feeValue = fee === "" ? undefined : parsePrice(fee);
  const valid = fee === "" || feeValue !== undefined;
  const submit = handleSubmit((values) => {
    if (!valid) return;
    const next = {
      ...supplier,
      name: values.name.trim(),
      ar: values.ar.trim(),
      area: values.area.trim(),
      policy: values.policy.trim(),
      fee: fee === "" ? undefined : feeValue,
      prepDays: Number(values.prepDays),
      returnWindowDays: Number(values.returnWindowDays),
      returnPolicy: values.returnPolicy.trim(),
      returnPolicyAr: values.returnPolicyAr.trim(),
    };
    if (!supplierSchema.safeParse(next).success) return;
    if (send({ type: "supplier", role: "admin", supplier: next }, "Supplier saved"))
      close();
  });
  return (
    <Dialog title={t("Supplier terms")} close={close}>
      <form className="stack supplier-editor" onSubmit={submit} noValidate>
        <div className="pair">
          <Field label={t("English name")}>
            <input dir="ltr" maxLength={60} {...register("name")} required />
          </Field>
          <Field label={t("Arabic name")}>
            <input dir="rtl" lang="ar" maxLength={60} {...register("ar")} required />
          </Field>
        </div>
        <div className="pair">
          <Field label={t("Area")}>
            <input maxLength={60} {...register("area")} required />
          </Field>
          <Field
            label={t("Delivery fee (EGP)")}
            hint={t("Leave the delivery fee empty to charge the zone rate.")}
            error={valid ? undefined : t("Use an amount with up to two decimals.")}
          >
            <input
              inputMode="decimal"
              placeholder={t("Zone rate")}
              {...register("fee")}
              aria-invalid={!valid}
            />
          </Field>
        </div>
        <div className="pair">
          <Field label={t("Preparation days")}>
            <input
              type="number"
              min={0}
              max={30}
              {...register("prepDays", { valueAsNumber: true })}
            />
          </Field>
          <Field
            label={t("Return window (days)")}
            hint={t(
              "The return window starts when the shipment is delivered, and a return dated later than it is refused.",
            )}
          >
            <input
              type="number"
              min={0}
              max={90}
              {...register("returnWindowDays", { valueAsNumber: true })}
            />
          </Field>
        </div>
        <Field
          label={t("Return policy (English)")}
          hint={t(
            "The window above is the number the store enforces and the number a buyer sees; keep it out of the sentence so the two cannot disagree.",
          )}
        >
          <textarea rows={2} maxLength={160} dir="ltr" {...register("returnPolicy")} />
        </Field>
        <Field label={t("Return policy (Arabic)")}>
          <textarea
            rows={2}
            maxLength={160}
            dir="rtl"
            lang="ar"
            {...register("returnPolicyAr")}
          />
        </Field>
        <Field label={t("Short policy note")}>
          <input maxLength={80} {...register("policy")} />
        </Field>
        <div className="between">
          <Button variant="text" onClick={close}>
            {t("Cancel")}
          </Button>
          <Button type="submit" disabled={isSubmitting || !valid}>
            {t("Save supplier")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
