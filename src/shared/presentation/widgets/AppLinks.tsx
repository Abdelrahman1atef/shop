import { useLocale } from "../../../core/i18n";

export function AppLinks() {
  const { t } = useLocale();
  return (
    <div className="apps">
      <a href="/">{t("Storefront")}</a>
      <a href="/admin/">{t("Super admin")}</a>
      <a href="/supplier/">{t("Supplier")}</a>
    </div>
  );
}
