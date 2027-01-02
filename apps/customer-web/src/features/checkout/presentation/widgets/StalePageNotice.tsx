import { useLocale } from "@shop/core/i18n";

/**
 * The state a tab left open through a deploy lands in.
 *
 * The server refuses the order on its contract version before it prices anything, so nothing was
 * written and nothing was charged. A sentence telling the buyer to reload is not enough on a
 * screen they are staring at, so this is the sentence and the control that does it - and the one
 * honest warning that pressing place again from here will be refused for the same reason, because
 * the page is still the old one.
 */
export function StalePageNotice({
  reload = () => window.location.reload(),
}: {
  /** Injected by the tests; the screen always reloads the page. */
  reload?: () => void;
}) {
  const { t } = useLocale();
  return (
    <div role="alert" className="warning stack" data-stale-page="true">
      <span>{t("This page is out of date. Reload it and place the order again.")}</span>
      <small>
        {t(
          "Nothing was ordered. Trying again without reloading is refused again, because this page still sends the old version.",
        )}
      </small>
      <small>
        {t(
          "Your cart is kept. An address you typed but did not save may need entering again.",
        )}
      </small>
      <button type="button" className="secondary" onClick={reload}>
        {t("Reload page")}
      </button>
    </div>
  );
}
