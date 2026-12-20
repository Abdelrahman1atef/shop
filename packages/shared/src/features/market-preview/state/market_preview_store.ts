import { createStore } from "zustand/vanilla";
import type { Preview } from "../data/model/responses/market_preview";
import type { PreviewSnapshot } from "../data/data_source/market_preview_data_source";
import type { MarketPreviewRepository } from "../data/repo/market_preview_repository";

export const market = "#/market";

export type MarketPreviewState = {
  data: Preview;
  raw: string | null;
  warning: string;
  notice: string;
  page: string;
  param: string;
  update: (edit: (draft: Preview) => void, message?: string) => boolean;
  save: (next: Preview, force?: boolean) => boolean;
  reload: () => void;
  setRoute: (route: string) => void;
  setNotice: (text: string) => void;
};

function snapshotOf(snapshot: PreviewSnapshot, page: string, param: string) {
  return {
    data: snapshot.data,
    raw: snapshot.raw,
    warning: snapshot.warning,
    page: page || "home",
    param,
  };
}

export function createMarketPreviewStore(
  repository: MarketPreviewRepository,
  initial: PreviewSnapshot,
  route: string,
) {
  const [page = "home", param = ""] = route.split("/");
  return createStore<MarketPreviewState>()((set, get) => ({
    ...snapshotOf(initial, page, param),
    notice: "",
    save(next, force = false) {
      const answer = repository.save(next, force, get().raw);
      if (answer instanceof Promise) return false;
      if (answer.isErr()) {
        const stale = answer.error.message.startsWith("Preview changed");
        set({
          warning: stale ? "" : "Unable to save preview. Check browser storage.",
          notice: stale ? answer.error.message : "",
        });
        if (stale) get().reload();
        return false;
      }
      const snapshot = answer.value;
      set({
        data: snapshot.data,
        raw: snapshot.raw,
        warning: snapshot.warning,
      });
      return true;
    },
    update(edit, message) {
      const draft = structuredClone(get().data);
      edit(draft);
      if (!get().save(draft)) return false;
      if (message) set({ notice: message });
      return true;
    },
    reload() {
      const answer = repository.read();
      if (answer instanceof Promise || answer.isErr()) return;
      set(snapshotOf(answer.value, get().page, get().param));
    },
    setRoute(route) {
      const [page = "home", param = ""] = route.split("/");
      set({ page: page || "home", param });
    },
    setNotice: (notice) => set({ notice }),
  }));
}
