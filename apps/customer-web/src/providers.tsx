import type { ReactNode } from "react";
import ar from "@shop/core/i18n/ar.customer.json";
import { registerArabic } from "@shop/core/i18n";

registerArabic(ar);
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@shop/core/query/query_client";
import { SharedProvider } from "@shop/shared/di/shared_di";
import { ShopToastHost } from "@shop/shared/presentation/widgets/ShopToastHost";
import { HomeProvider } from "./features/home/di/home_di";
import { CatalogProvider } from "./features/catalog/di/catalog_di";
import { ProductDetailsProvider } from "./features/product-details/di/product_details_di";
import { CartProvider } from "./features/cart/di/cart_di";
import { CheckoutProvider } from "./features/checkout/di/checkout_di";
import { OrdersProvider } from "@shop/shared/features/orders/di/orders_di";
import { StorePagesProvider } from "@shop/shared/features/store-pages/di/store_pages_di";

/** Composition root for the storefront: one provider per feature, no DI library. */
export function StorefrontProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SharedProvider>
        <HomeProvider>
          <CatalogProvider>
            <ProductDetailsProvider>
              <CartProvider>
                <CheckoutProvider>
                  <OrdersProvider>
                    <StorePagesProvider>
                      {children}
                      <ShopToastHost />
                    </StorePagesProvider>
                  </OrdersProvider>
                </CheckoutProvider>
              </CartProvider>
            </ProductDetailsProvider>
          </CatalogProvider>
        </HomeProvider>
      </SharedProvider>
    </QueryClientProvider>
  );
}
