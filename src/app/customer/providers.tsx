import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../../core/query/query_client";
import { SharedProvider } from "../../shared/di/shared_di";
import { ShopToastHost } from "../../shared/presentation/widgets/ShopToastHost";
import { HomeProvider } from "../../features/home/di/home_di";
import { CatalogProvider } from "../../features/catalog/di/catalog_di";
import { ProductDetailsProvider } from "../../features/product-details/di/product_details_di";
import { CartProvider } from "../../features/cart/di/cart_di";
import { CheckoutProvider } from "../../features/checkout/di/checkout_di";
import { OrdersProvider } from "../../features/orders/di/orders_di";
import { StorePagesProvider } from "../../features/store-pages/di/store_pages_di";
import { MarketPreviewProvider } from "../../features/market-preview/di/market_preview_di";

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
                      <MarketPreviewProvider>
                        {children}
                        <ShopToastHost />
                      </MarketPreviewProvider>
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
