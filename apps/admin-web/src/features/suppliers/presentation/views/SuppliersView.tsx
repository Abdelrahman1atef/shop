import { useState } from "react";
import { useForm } from "react-hook-form";
import { PenLine, Truck, Undo2 } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { Button, Card, Field } from "@shop/core/ui";
import { WorkspaceTitle } from "@shop/shared/presentation/widgets/WorkspaceTitle";
import { Dialog } from "@shop/shared/presentation/widgets/AppDialog";
import { parsePrice, type Role } from "@shop/shared/domain/shop";
import {
  returnPolicyFor,
  supplierSchema,
  type Supplier,
} from "@shop/shared/domain/suppliers";
import { useShop } from "@shop/shared/state/use_shop";
import "../styles/suppliers.css";

/**
 * The supplier registry, and the three commercial promises each supplier makes: how long it
 * takes to prepare an order, how long a buyer has to return something, and the words that go
 * with that window. They are stored on the supplier, shown on the product page and enforced by
 * the return command, so they are edited here rather than typed into a page.
 */
export function SuppliersView({ role }: { role: Role }) {
  const { shop } = useShop();
  const { t, label, money, number } = useLocale();
  const [editing, edit] = useState<Supplier | null>(null);
  const suppliers = shop.suppliers ?? [];
  return (
    <>
      <WorkspaceTitle title={t("Suppliers")} />
      <Card className="stack">
        <p className="muted">
          {t(
            "Each supplier prepares its own orders and sets its own return window. A buyer sees both on the product page, and the return window is what the return command enforces.",
          )}
        </p>
        <div className="grid supplier-cards">
          {suppliers.map((supplier) => {
            const products = shop.products.filter((product) =>
              (product.offers ?? []).some((offer) => offer.supplier === supplier.id),
            ).length;
            return (
              <Card as="article" size="compact" className="supplier-card stack" key={supplier.id}>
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
                  {role === "admin" && (
                    <Button variant="text" onClick={() => edit(supplier)}>
                      <PenLine size={16} />
                      {t("Edit terms")}
                    </Button>
                  )}
                </div>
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
                  <li className="muted">
                    <bdi>{returnPolicyFor(supplier, "en")}</bdi>
                  </li>
                  <li className="muted">
                    {number(products)} {t("listings")} ·{" "}
                    {supplier.fee === undefined
                      ? t("Zone delivery fee")
                      : t("Delivery fee") + " " + money(supplier.fee)}
                  </li>
                </ul>
              </Card>
            );
          })}
        </div>
      </Card>
      {editing && (
        <SupplierEditor supplier={editing} close={() => edit(null)} />
      )}
    </>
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
