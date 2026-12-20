import { useLocale } from "@shop/core/i18n";
import { WorkspaceTitle } from "@shop/shared/presentation/widgets/WorkspaceTitle";
import { DeliveryZonesView } from "./DeliveryZonesView";

export function DeliveryZonesPageView() {
  const { t } = useLocale();
  return (
    <>
      <WorkspaceTitle title={t("Delivery zones")} />
      <DeliveryZonesView />
    </>
  );
}
