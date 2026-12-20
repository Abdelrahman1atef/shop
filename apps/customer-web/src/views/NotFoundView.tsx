import { Link } from "react-router";
import { useLocale } from "@shop/core/i18n";

export function NotFoundView() {
  const { t } = useLocale();
  return (
    <section className="page-article stack">
      <h1>{t("Page not found")}</h1>
      <p className="muted">
        {t("We could not find the page you were looking for.")}
      </p>
      <Link className="primary" to="/">
        {t("Back to the store")}
      </Link>
    </section>
  );
}
