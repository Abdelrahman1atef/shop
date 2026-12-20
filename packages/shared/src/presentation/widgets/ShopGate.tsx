import type { ReactNode } from "react";
import { useLocale } from "@shop/core/i18n";
import { StatePanel } from "@shop/core/ui";
import { failureMessageKey } from "@shop/core/result/failure";
import { useShopScreen } from "../../state/use_shop";

/**
 * Renders the shop session's own loading and error case once, at the root of
 * every app, so the screens inside can keep treating `shop` as ready.
 *
 * Without this, a session that is not ready reaches `useShop()` and throws,
 * which is a white page because nothing catches it.
 *
 * The local storage session answers synchronously, so today the store never
 * reports loading or error and only the ready branch renders. The gate is here
 * for the asynchronous storage and API path, which does report both.
 */
export function ShopGate({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const screen = useShopScreen();
  if (screen.status === "loading")
    return (
      <div className="page">
        <StatePanel tone="loading" title={t("Loading the store…")} />
      </div>
    );
  if (screen.status === "error")
    return (
      <div className="page">
        <StatePanel
          tone="error"
          title={t("We could not open the store.")}
          detail={t(failureMessageKey(screen.failure))}
          action={{
            label: t("Reload"),
            onClick: () => window.location.reload(),
          }}
        />
      </div>
    );
  return <>{children}</>;
}
