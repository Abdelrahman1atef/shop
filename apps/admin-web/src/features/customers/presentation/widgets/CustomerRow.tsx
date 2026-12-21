import { useLocale } from "@shop/core/i18n";
import type { Customer } from "@shop/shared/domain/customers";

/**
 * One customer in the list: who they are, what they have bought, and whether the shop is
 * taking their orders. The whole row is the button that opens them, so the target is the row
 * rather than a small word at its end.
 */
export function CustomerRow({
  customer,
  open,
  onOpen,
}: {
  customer: Customer;
  open: boolean;
  onOpen: () => void;
}) {
  const { t, number, money, date } = useLocale();
  const blocked = customer.status === "blocked";
  return (
    <li>
      <button
        type="button"
        className={"customer-row" + (open ? " customer-row--open" : "")}
        aria-pressed={open}
        onClick={onOpen}
      >
        <span className="customer-row__who">
          <strong>
            <bdi>{customer.name}</bdi>
          </strong>
          <small className="customer-row__phone" dir="ltr">
            {customer.displayPhone}
          </small>
        </span>
        <span className="customer-row__facts">
          <span>
            <small>{t("Orders")}</small>
            <strong>{number(customer.orderCount)}</strong>
          </span>
          <span>
            <small>{t("Spent")}</small>
            <strong>
              <bdi>{money(customer.spent)}</bdi>
            </strong>
          </span>
          <span>
            <small>{t("Last order")}</small>
            <strong>{date(customer.lastOrder)}</strong>
          </span>
          <span>
            <small>{t("City")}</small>
            <strong>
              <bdi>{customer.city}</bdi>
            </strong>
          </span>
        </span>
        <span className={"pill " + (blocked ? "Rejected" : "Published")}>
          {t(blocked ? "Blocked" : "Active")}
        </span>
      </button>
    </li>
  );
}
