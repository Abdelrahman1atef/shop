import { useMemo, useEffect } from "react";
import { useUiStore } from "@shop/shared/state/ui_store";
import { RouterProvider } from "react-router";
import { StorefrontProviders } from "./providers";
import { createCustomerRouter } from "./router";
import "./styles/shop.css";

/** The customer application root. */
export function Storefront() {
  const router = useMemo(() => createCustomerRouter(), []);
  useEffect(() => {
    useUiStore.getState().close();
  }, []);
  return (
    <StorefrontProviders>
      <RouterProvider router={router} />
    </StorefrontProviders>
  );
}
