import { Boxes, PenLine, Plus, Trash2 } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { Photo } from "@shop/core/ui";
import { useShop } from "../../../../state/use_shop";
import { Dialog } from "../../../../presentation/widgets/AppDialog";
import {
  bundleProblemKey,
  bundleProblems,
  type Bundle,
} from "../../../../domain/bundles";
import { bundleIndex } from "../../../../domain/cart";
import type { Role } from "../../../../domain/shop";
import { activeSupplierId } from "../../../../domain/suppliers";
import "../styles/bundles.css";

/**
 * Bundles: several products sold as one unit. The list an admin or a supplier works from, with the
 * set's own price, status and academic year, and the offers it is made of.
 */
export function BundlesSection({
  role,
  edit,
  remove,
}: {
  role: Role;
  edit: (bundle: Bundle | "new") => void;
  remove: (bundle: Bundle) => void;
}) {
  const { shop } = useShop();
  const { t, label, money, number } = useLocale();
  const supplier = role === "supplier" ? activeSupplierId : undefined;
  const bundles = (shop.bundles ?? []).filter(
    (bundle) => !supplier || bundle.supplier === supplier,
  );
  const index = bundleIndex(shop);
  const seller = (id: string) =>
    (shop.suppliers ?? []).find((row) => row.id === id)?.name ?? id;
  return (
    <section className="bundles stack">
      <div className="between heading">
        <h2 className="inline">
          <Boxes size={20} />
          {t("Bundles")}
        </h2>
        <button className="secondary" onClick={() => edit("new")}>
          <Plus size={18} />
          {t("New bundle")}
        </button>
      </div>
      {bundles.length === 0 ? (
        <div className="purchase-panel stack empty-bundles">
          <strong>{t("No bundles yet.")}</strong>
          <small>
            {t("A bundle is several products sold together as one unit, at one price.")}
          </small>
          <button className="primary" onClick={() => edit("new")}>
            <Plus size={18} />
            {t("Create the first bundle")}
          </button>
        </div>
      ) : (
        <div className="bundle-cards">
          {bundles.map((bundle) => {
            const problems = bundleProblems(bundle, index);
            return (
              <article className="purchase-panel stack bundle-card" key={bundle.id}>
                <div className="inline">
                  <span className="bundle-picture">
                    <Photo image={bundle.image} />
                  </span>
                  <div className="stack">
                    <strong>
                      <bdi>{label(bundle)}</bdi>
                    </strong>
                    <small>
                      <bdi>{seller(bundle.supplier)}</bdi> ·{" "}
                      {number(bundle.components.length)} {t("products")}
                    </small>
                  </div>
                </div>
                <div className="between">
                  <bdi>{money(bundle.price)}</bdi>
                  <span className={"pill " + (bundle.status === "Published" ? "Delivered" : "Processing")}>
                    {t(bundle.status)}
                  </span>
                </div>
                {bundle.year && (
                  <small>{t("Year {{year}}", { year: number(bundle.year) })}</small>
                )}
                {problems.length > 0 && (
                  <small className="warning">
                    {t(bundleProblemKey(problems[0]))}
                  </small>
                )}
                <div className="inline">
                  <button className="secondary" onClick={() => edit(bundle)}>
                    <PenLine size={16} />
                    {t("Edit bundle")}
                  </button>
                  <button
                    className="text-link danger"
                    onClick={() => remove(bundle)}
                  >
                    <Trash2 size={16} />
                    {t("Delete bundle")}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** The confirm step a delete deserves: the safe choice is focused and first. */
export function DeleteBundleDialog({
  close,
  confirm,
}: {
  close: () => void;
  confirm: () => void;
}) {
  const { t } = useLocale();
  return (
    <Dialog title={t("Delete bundle?")} close={close}>
      <p>{t("This removes the set. Products and their offers stay.")}</p>
      <div className="inline">
        <button className="secondary" data-autofocus onClick={close}>
          {t("Keep bundle")}
        </button>
        <button className="danger" onClick={confirm}>
          {t("Delete bundle")}
        </button>
      </div>
    </Dialog>
  );
}
