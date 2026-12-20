import { useLocale } from "../../../../core/i18n";
import { WorkspaceTitle } from "../../../../shared/presentation/widgets/WorkspaceTitle";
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
