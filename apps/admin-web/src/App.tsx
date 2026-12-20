import { useMemo, useEffect } from "react";
import { useUiStore } from "@shop/shared/state/ui_store";
import { RouterProvider } from "react-router";
import { AdminProviders } from "./providers";
import { createAdminRouter } from "./router";

/** The admin application root. */
export function Admin() {
  const router = useMemo(() => createAdminRouter(), []);
  useEffect(() => {
    useUiStore.getState().close();
  }, []);
  return (
    <AdminProviders>
      <RouterProvider router={router} />
    </AdminProviders>
  );
}
