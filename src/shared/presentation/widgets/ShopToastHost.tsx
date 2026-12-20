import { useEffect } from "react";
import { AppToast } from "../../../core/ui";
import { useLocale } from "../../../core/i18n";
import { useShopNotice, useShopWarning } from "../../state/use_shop";
import { useShopStore } from "../../state/shop_store";
import "../../../core/theme/base.css";

/** Renders the shared storage warning and the session toast. */
export function ShopToastHost() {
  const { t } = useLocale();
  const warning = useShopWarning();
  const notice = useShopNotice();
  const clear = useShopStore((state) => state.clear);
  useEffect(() => {
    clear();
  }, [clear]);
  useEffect(() => {
    if (!notice.text || notice.failed) return;
    const timer = setTimeout(clear, 2600);
    return () => clearTimeout(timer);
  }, [notice, clear]);
  return (
    <>
      {warning && (
        <div role="alert" className="warning">
          {t(warning)}
        </div>
      )}
      {notice.text && (
        <AppToast failed={notice.failed} close={clear}>
          {t(notice.text)}
        </AppToast>
      )}
    </>
  );
}
