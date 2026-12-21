import { create } from "zustand";
import type { CustomerStatus } from "@shop/shared/domain/customers";

/**
 * What the customers screen remembers between renders: the search, the status filter and the
 * customer whose detail is open. It is screen state, not data — the customers themselves are
 * derived from the orders every time the shop changes.
 */
type CustomersStore = {
  query: string;
  status: CustomerStatus | "all";
  /** The canonical phone number of the customer the detail panel shows. */
  selected?: string;
  setQuery: (query: string) => void;
  setStatus: (status: CustomerStatus | "all") => void;
  select: (phone?: string) => void;
};

export const useCustomersStore = create<CustomersStore>()((set) => ({
  query: "",
  status: "all",
  selected: undefined,
  setQuery: (query) => set({ query }),
  setStatus: (status) => set({ status }),
  select: (selected) => set({ selected }),
}));
