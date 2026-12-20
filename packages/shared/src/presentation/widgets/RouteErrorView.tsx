import { useNavigate, useRouteError } from "react-router";
import { useLocale } from "@shop/core/i18n";
import { StatePanel } from "@shop/core/ui";
import { failureMessageKey } from "@shop/core/result/failure";
import { toFailure } from "@shop/core/result/error_handler";

/**
 * The router's errorElement. A screen that throws while rendering is replaced
 * by this panel inside the app's layout, so the header, the navigation and the
 * history stay usable instead of the whole shell disappearing.
 */
export function RouteErrorView() {
  const { t } = useLocale();
  const navigate = useNavigate();
  const failure = toFailure(useRouteError());
  return (
    <StatePanel
      tone="error"
      title={t("This screen could not be shown.")}
      detail={t(failureMessageKey(failure))}
      action={{
        label: t("Back to the start"),
        onClick: () => navigate("/"),
      }}
    />
  );
}
