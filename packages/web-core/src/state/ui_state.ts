import { createStore, type Store } from "./store";

/**
 * Ephemeral UI state: the modal that is open, the row that is selected, the
 * tab index. It belongs to one screen, it is not shared, and it must never be
 * persisted: a reload is allowed to forget it.
 *
 * Keeping it in its own factory makes the difference visible at the call site,
 * instead of burying a modal flag in the same store as the catalogue.
 */
export type UiStore<T> = Store<T> & { reset(): void };

export function createUiStore<T>(initial: T): UiStore<T> {
  return createStore(initial);
}

/** The common shape: one open panel, one selected id, one draft flag. */
export type PanelState = { open: boolean; id?: string };

export function createPanelStore(initial: PanelState = { open: false }): UiStore<PanelState> {
  return createUiStore<PanelState>(initial);
}

export function openPanel(store: UiStore<PanelState>, id?: string) {
  store.set({ open: true, id });
}

export function closePanel(store: UiStore<PanelState>) {
  store.set({ open: false });
}
