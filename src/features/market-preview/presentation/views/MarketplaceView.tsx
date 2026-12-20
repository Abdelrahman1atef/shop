import { useStore } from "zustand";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { FlaskConical, RotateCcw } from "lucide-react";
import { useLocale } from "../../../../core/i18n";
import { Dialog } from "../../../../shared/presentation/widgets/AppDialog";
import {
  MarketPreviewProvider,
  useMarketPreviewRepository,
} from "../../di/market_preview_di";
import { samplePreview } from "../../data/model/responses/market_preview";
import { previewStorageKey } from "../../data/model/enums/preview_storage";
import {
  createMarketPreviewStore,
  market,
} from "../../state/market_preview_store";
import { MarketPreviewContext } from "../../state/use_market";
import "../../presentation/styles/market.css";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/**
 * The connected design prototype. It owns its own sample data and hash routes
 * and stays outside the app router, exactly as it did before the restructure.
 */
export function Marketplace({
  children,
  preview,
  app,
}: {
  children: ReactNode;
  preview: ReactNode;
  app: "store" | "supplier" | "admin";
}) {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  if (hash !== market && !hash.startsWith(market + "/")) return children;
  return (
    <MarketPreviewProvider>
      <MarketPreviewShell route={hash.slice(market.length + 1)} app={app}>
        {preview}
      </MarketPreviewShell>
    </MarketPreviewProvider>
  );
}

function MarketPreviewShell({
  children,
  route,
  app,
}: {
  children: ReactNode;
  route: string;
  app: string;
}) {
  const { t } = useLocale();
  const repository = useMarketPreviewRepository();
  const [store] = useState(() => {
    const initial = repository.read();
    return createMarketPreviewStore(
      repository,
      initial instanceof Promise
        ? { data: samplePreview(), raw: null, warning: "" }
        : initial.unwrapOr({ data: samplePreview(), raw: null, warning: "" }),
      route,
    );
  });
  const state = useStore(store);
  const [reset, confirm] = useState(false);
  useEffect(() => {
    store.getState().setRoute(route);
    document.title = t("Marketplace preview") + " · Kelancare";
    window.scrollTo(0, 0);
    document.getElementById("preview-main")?.focus({ preventScroll: true });
  }, [route, t, store]);
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (!event.key || event.key === previewStorageKey) store.getState().reload();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [store]);
  useEffect(() => {
    if (state.notice) {
      const timer = setTimeout(() => store.getState().setNotice(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [state.notice, store]);
  return (
    <MarketPreviewContext.Provider value={store}>
      <div className="mk">
        <div className="mk-demo">
          <div className="mk-width between">
            <strong className="inline">
              <FlaskConical size={16} />
              {t("Simulation only")}
            </strong>
            <div className="mk-actions">
              {[
                ["store", "Storefront"],
                ["supplier", "Supplier portal"],
                ["admin", "Super admin"],
              ].map(([id, name]) => (
                <a
                  key={id}
                  aria-current={app === id ? "page" : undefined}
                  href={(id === "store" ? "/" : "/" + id + "/") + market}
                >
                  {t(name)}
                </a>
              ))}
            </div>
            <a href={location.pathname}>{t("Exit preview")}</a>
            <button
              className="inline"
              onClick={() => confirm(true)}
              aria-label={t("Reset preview")}
              title={t("Reset preview")}
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>
        {state.warning ? (
          <div className="mk-width warning" role="alert">
            {t(state.warning)}{" "}
            <button onClick={() => store.getState().reload()}>{t("Retry")}</button>
          </div>
        ) : (
          children
        )}
        {state.notice && (
          <button
            className="toast"
            role="status"
            onClick={() => store.getState().setNotice("")}
          >
            {t(state.notice)}
          </button>
        )}
        {reset && (
          <Dialog title={t("Reset preview")} close={() => confirm(false)}>
            <p>{t("Restore marketplace samples in all three previews?")}</p>
            <button
              className="primary"
              onClick={() => {
                store.getState().save(samplePreview(), true);
                confirm(false);
              }}
            >
              {t("Reset preview")}
            </button>
          </Dialog>
        )}
      </div>
    </MarketPreviewContext.Provider>
  );
}
