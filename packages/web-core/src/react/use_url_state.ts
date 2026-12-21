import { useCallback, useMemo, useSyncExternalStore } from "react";
import { createUrlState, readUrlState, type HistoryRules, type UrlSpec, type UrlState } from "../url/url_state";

export type UrlStateBinding = {
  state: UrlState;
  write: (patch: UrlState, mode?: "push" | "replace") => { search: string; changed: string[]; mode: "push" | "replace" };
};

/**
 * Filters, sort and page, bound to the address bar. The browser's own history is
 * the store, so the back button and a shared link work without extra code.
 */
export function useUrlState(options: { spec: UrlSpec; rules?: HistoryRules; target?: Window }): UrlStateBinding {
  const target = options.target ?? (typeof window === "undefined" ? undefined : window);
  const adapter = useMemo(
    () =>
      createUrlState({
        spec: options.spec,
        rules: options.rules,
        history: (target ?? { location: { search: "", pathname: "/", hash: "" }, pushState: () => {}, replaceState: () => {} }) as unknown as Parameters<typeof createUrlState>[0]["history"],
        target: target ?? undefined,
      }),
    [options.spec, options.rules, target],
  );
  const subscribe = useCallback((onChange: () => void) => adapter.subscribe(() => onChange()), [adapter]);
  const snapshot = useCallback(() => (target ? target.location.search : ""), [target]);
  const search = useSyncExternalStore(subscribe, snapshot, snapshot);
  return { state: readUrlState(search, options.spec), write: adapter.write };
}
