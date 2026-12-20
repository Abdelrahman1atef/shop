import { Link } from "react-router";
import { useLocale } from "../../../core/i18n";
import { Logo } from "../../../core/ui";
import { routeNames } from "../../../core/router/route_names";
import { AppLinks } from "../../../shared/presentation/widgets/AppLinks";
import { pageNames, pageIds } from "../../../shared/domain/content";

export function StoreFooter() {
  const { t } = useLocale();
  return (
    <footer className="wrap between">
      <Logo />
      <div className="apps">
        {pageIds.map((key) => (
          <Link key={key} to={key === "about" ? routeNames.customer.about : routeNames.customer.privacy}>
            {t(pageNames[key])}
          </Link>
        ))}
      </div>
      <AppLinks />
    </footer>
  );
}
