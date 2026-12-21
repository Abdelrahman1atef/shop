import { useLocale } from "../i18n";
import { StatePanel } from "./StatePanel";

/**
 * What a screen shows while its own chunk is on the way.
 *
 * It is the same loading block every screen already uses, so the first thing a
 * split route shows is not a second, quieter design. The copy comes from the
 * locale rather than from the caller, because the caller is the chunk that has
 * not arrived yet.
 */
export function RouteFallback() {
  const { t } = useLocale();
  return <StatePanel tone="loading" title={t("Loading the screen")} />;
}
