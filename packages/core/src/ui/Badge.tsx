import { useLocale } from "../i18n";

export function Badge({ status }: { status: string }) {
  const { t } = useLocale();
  const tone = ["Approved", "Delivered", "Active", "In stock"].includes(status)
    ? "Published"
    : [
          "Rejected",
          "Suspended",
          "Out of stock",
          "Delayed",
          "Cancelled",
        ].includes(status)
      ? "Rejected"
      : ["Pending", "New", "Invited", "Low stock"].includes(status)
        ? "Pending"
        : "Shipped";
  return <span className={"pill " + tone}>{t(status)}</span>;
}
