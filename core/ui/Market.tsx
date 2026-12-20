import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { FlaskConical, RotateCcw } from "lucide-react";
import {
  catalog,
  keyOf,
  parseChoice,
  previewSchema,
  samplePreview,
  type Preview,
  type Choice,
} from "../domain/market";
import { Appearance } from "./Appearance";
import { Dialog, Language, Logo } from "./components";
import { useLocale } from "./locale";
import "./market.css";

export const market = "#/market";
const storageKey = "kelancare.market.preview.1";
type Context = {
  data: Preview;
  page: string;
  param: string;
  update: (edit: (draft: Preview) => void, message?: string) => boolean;
};
const context = createContext<Context | null>(null);
export function useMarket() {
  return useContext(context)!;
}
function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
function read() {
  try {
    const raw = localStorage.getItem(storageKey);
    return {
      data: raw ? previewSchema.parse(JSON.parse(raw)) : samplePreview(),
      raw,
      warning: "",
    };
  } catch {
    return {
      data: samplePreview(),
      raw: null,
      warning: "Preview unavailable. Reset the samples or retry.",
    };
  }
}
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
    <PreviewShell route={hash.slice(market.length + 1)} app={app}>
      {preview}
    </PreviewShell>
  );
}
function PreviewShell({
  children,
  route,
  app,
}: {
  children: ReactNode;
  route: string;
  app: string;
}) {
  const { t } = useLocale();
  const [snapshot, set] = useState(read);
  const { data, raw, warning } = snapshot;
  const [notice, show] = useState("");
  const [reset, confirm] = useState(false);
  const [page = "home", param = ""] = route.split("/");
  const reload = () => set(read());
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (!e.key || e.key === storageKey) reload();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    document.title = t("Marketplace preview") + " · Kelancare";
    window.scrollTo(0, 0);
    document.getElementById("preview-main")?.focus({ preventScroll: true });
  }, [route, t]);
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => show(""), 3000);
      return () => clearTimeout(timer);
    }
  }, [notice]);
  function save(next: Preview, force = false) {
    try {
      if (!force && localStorage.getItem(storageKey) !== raw) {
        reload();
        show("Preview changed. Review the latest details.");
        return false;
      }
      const serialized = JSON.stringify(previewSchema.parse(next));
      localStorage.setItem(storageKey, serialized);
      set({ data: next, raw: serialized, warning: "" });
      return true;
    } catch {
      set({
        ...snapshot,
        warning: "Unable to save preview. Check browser storage.",
      });
      return false;
    }
  }
  const update: Context["update"] = (edit, message) => {
    const draft = structuredClone(data);
    edit(draft);
    if (!save(draft)) return false;
    if (message) show(message);
    return true;
  };
  return (
    <context.Provider value={{ data, page: page || "home", param, update }}>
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
        {warning ? (
          <div className="mk-width warning" role="alert">
            {t(warning)} <button onClick={reload}>{t("Retry")}</button>
          </div>
        ) : (
          children
        )}
        {notice && (
          <button className="toast" role="status" onClick={() => show("")}>
            {t(notice)}
          </button>
        )}
        {reset && (
          <Dialog title={t("Reset preview")} close={() => confirm(false)}>
            <p>{t("Restore marketplace samples in all three previews?")}</p>
            <button
              className="primary"
              onClick={() => {
                save(samplePreview(), true);
                confirm(false);
              }}
            >
              {t("Reset preview")}
            </button>
          </Dialog>
        )}
      </div>
    </context.Provider>
  );
}
export function MarketBar({ children }: { children: ReactNode }) {
  return (
    <div className="mk-bar">
      <div className="mk-width between">
        <Logo href={market} />
        {children}
        <div className="inline">
          <Appearance />
          <Language />
        </div>
      </div>
    </div>
  );
}
export function Variant({ choice }: { choice: Choice }) {
  const { t } = useLocale();
  const p = catalog[choice.product];
  return (
    <bdi>
      {t(p.values[choice.value])} · {t(p.formats[choice.format])} ·{" "}
      {choice.pack ? t("Pack of") + " " + p.pack : t("Single")}
    </bdi>
  );
}
export function Selector({
  choice,
  change,
}: {
  choice: Choice;
  change: (c: Choice) => void;
}) {
  const { t } = useLocale();
  const p = catalog[choice.product];
  const groups = [
    { label: p.option, options: p.values, key: "value" },
    { label: "Format", options: p.formats, key: "format" },
    {
      label: "Package",
      options: ["Single", t("Pack of") + " " + p.pack],
      key: "pack",
    },
  ] as const;
  return (
    <div className="stack">
      {groups.map((g) => (
        <div
          role="group"
          aria-label={t(g.label)}
          className="mk-actions"
          key={g.key}
        >
          <strong>{t(g.label)}</strong>
          {g.options.map((v, i) => (
            <button
              key={v}
              className="secondary"
              aria-pressed={Number(choice[g.key]) === i}
              onClick={() =>
                change({ ...choice, [g.key]: g.key === "pack" ? !!i : i })
              }
            >
              {t(v)}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
export function choiceLink(choice: Choice) {
  return market + "/item/" + keyOf(choice);
}
export function useChoice() {
  const { param } = useMarket();
  const [selected, select] = useState<Choice>();
  return [selected ?? parseChoice(param), select] as const;
}
export function Badge({ status }: { status: string }) {
  const { t } = useLocale();
  const tone = ["Approved", "Delivered", "Active", "In stock"].includes(status)
    ? "Published"
    : [
          "Rejected",
          "Suspended",
          "Out of stock",
          "Delayed",
          "Cancelled",
        ].includes(status)
      ? "Rejected"
      : ["Pending", "New", "Invited", "Low stock"].includes(status)
        ? "Pending"
        : "Shipped";
  return <span className={"pill " + tone}>{t(status)}</span>;
}
export function useLoading() {
  const [loading, set] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => set(false), 200);
    return () => clearTimeout(timer);
  }, []);
  return loading;
}
