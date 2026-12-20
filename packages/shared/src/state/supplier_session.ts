import { create } from "zustand";
import { activeSupplierId, type SupplierId } from "../domain/suppliers";

/**
 * Which supplier the current session acts as. One supplier app, one session, so this holds the
 * id the app was opened as; every scoped read takes it as a parameter rather than reaching for a
 * constant, so a second supplier session or a different seeded supplier changes one value here.
 */
type SupplierSession = {
  supplier: SupplierId;
  actAs: (supplier: SupplierId) => void;
};

export const useSupplierSession = create<SupplierSession>()((set) => ({
  supplier: activeSupplierId,
  actAs: (supplier) => set({ supplier }),
}));

/** The session supplier, for a caller outside React. */
export function supplierSession(): SupplierId {
  return useSupplierSession.getState().supplier;
}
