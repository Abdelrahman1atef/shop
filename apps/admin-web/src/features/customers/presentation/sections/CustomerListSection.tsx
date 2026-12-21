import { useMemo } from "react";
import { Search } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { Select, StatePanel, Toolbar, ToolbarField } from "@shop/core/ui";
import {
  phoneDigits,
  type Customer,
  type CustomerStatus,
} from "@shop/shared/domain/customers";
import { useCustomersStore } from "../../state/customers_store";
import { CustomerRow } from "../widgets/CustomerRow";

/**
 * How a customer answers the search: their name, their city, or any part of their number in
 * either set of digits. A number typed as ٠١٠٠ finds the customer stored as +201000…
 */
function matches(customer: Customer, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const digits = phoneDigits(needle);
  if (digits.length > 1) {
    return (
      phoneDigits(customer.displayPhone).includes(digits) ||
      phoneDigits(customer.phone).includes(digits)
    );
  }
  return (
    customer.name.toLowerCase().includes(needle) ||
    customer.city.toLowerCase().includes(needle) ||
    customer.district.toLowerCase().includes(needle)
  );
}

export function CustomerListSection({ customers }: { customers: Customer[] }) {
  const { t, number } = useLocale();
  const { query, status, selected, setQuery, setStatus, select } =
    useCustomersStore();
  const shown = useMemo(
    () =>
      customers.filter(
        (customer) =>
          (status === "all" || customer.status === status) &&
          matches(customer, query),
      ),
    [customers, status, query],
  );
  const narrowed = Boolean(query.trim()) || status !== "all";
  return (
    <section className="panel customers-list" aria-label={t("Customers")}>
      <Toolbar label={t("Search and filter customers")} flush>
        <ToolbarField label={t("Search")} wide>
          <span className="search-field">
            <Search size={18} aria-hidden />
            <input
              type="search"
              aria-label={t("Search customers")}
              placeholder={t("Search by name or phone")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </span>
        </ToolbarField>
        <ToolbarField label={t("Status")}>
          <Select
            label={t("Status")}
            value={status}
            onChange={(value) => setStatus(value as CustomerStatus | "all")}
            options={[
              { value: "all", label: t("All") },
              { value: "active", label: t("Active") },
              { value: "blocked", label: t("Blocked") },
            ]}
          />
        </ToolbarField>
      </Toolbar>
      {shown.length ? (
        <>
          <p className="muted customers-count">
            {t("{{count}} customers", { count: number(shown.length) })}
          </p>
          <ul className="customers-rows">
            {shown.map((customer) => (
              <CustomerRow
                key={customer.phone}
                customer={customer}
                open={customer.phone === selected}
                onOpen={() => select(customer.phone)}
              />
            ))}
          </ul>
        </>
      ) : (
        <StatePanel
          tone="empty"
          title={
            narrowed
              ? t("No customers match this search.")
              : t("No customers yet.")
          }
          detail={
            narrowed
              ? t("Clear the search to see every customer again.")
              : t("A customer appears here after their first order.")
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
    </section>
  );
}
