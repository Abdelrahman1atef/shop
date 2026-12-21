import { useMemo } from "react";
import { useLocale } from "@shop/core/i18n";
import { WorkspaceTitle } from "@shop/shared/presentation/widgets/WorkspaceTitle";
import { deriveCustomers } from "@shop/shared/domain/customers";
import { useShop } from "@shop/shared/state/use_shop";
import { useCustomersStore } from "../../state/customers_store";
import { CustomerListSection } from "../sections/CustomerListSection";
import { CustomerDetailSection } from "../sections/CustomerDetailSection";
import "../styles/customers.css";

/**
 * The customers screen: the people who have ordered, one row per phone number.
 *
 * Nothing here creates a customer. The storefront has no accounts, so a customer is the set of
 * orders placed against one number, and this screen reads them back as one person: what they
 * have spent, when they first and last ordered, where they have had things delivered. The two
 * fields the shop owns — the status and the internal note — are the only things written.
 */
export function CustomersView() {
  const { t, number } = useLocale();
  const { shop } = useShop();
  const customers = useMemo(() => deriveCustomers(shop), [shop]);
  const { selected, select } = useCustomersStore();
  const open = customers.find((customer) => customer.phone === selected);
  return (
    <>
      <WorkspaceTitle title={t("Customers")}>
        <small className="muted">
          {t("{{count}} customers", { count: number(customers.length) })}
        </small>
      </WorkspaceTitle>
      <div className={"customers-layout" + (open ? " customers-layout--open" : "")}>
        <CustomerListSection customers={customers} />
        {open ? (
          <CustomerDetailSection
            // Keyed by the customer, so the note field starts empty of the last customer's note.
            key={open.phone}
            customer={open}
            close={() => select(undefined)}
          />
        ) : (
          <section
            className="panel customers-detail stack"
            aria-label={t("Customer details")}
          >
            <p className="muted">
              {t(
                "Choose a customer to see their orders, their addresses and their note.",
              )}
            </p>
          </section>
        )}
      </div>
    </>
  );
}
