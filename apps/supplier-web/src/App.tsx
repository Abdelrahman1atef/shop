import { useMemo, useEffect } from "react";
import { useUiStore } from "@shop/shared/state/ui_store";
import { RouterProvider } from "react-router";
import { SupplierProviders } from "./providers";
import { createSupplierRouter } from "./router";

/** The supplier application root. */
export function Supplier() {
  const router = useMemo(() => createSupplierRouter(), []);
  useEffect(() => {
    useUiStore.getState().close();
  }, []);
  return (
    <SupplierProviders>
      <RouterProvider router={router} />
    </SupplierProviders>
  );
}
