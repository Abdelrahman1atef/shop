import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../../core/query/query_client";
import { SharedProvider } from "../../shared/di/shared_di";
import { ShopToastHost } from "../../shared/presentation/widgets/ShopToastHost";
import { MarketPreviewProvider } from "../../features/market-preview/di/market_preview_di";
import { ProductsProvider } from "../../features/products/di/products_di";
import { CategoriesProvider } from "../../features/categories/di/categories_di";
import { ReviewsProvider } from "../../features/reviews/di/reviews_di";
import { OrdersProvider } from "../../features/orders/di/orders_di";
import { AccountingProvider } from "../../features/accounting/di/accounting_di";
import { DeliveryZonesProvider } from "../../features/delivery-zones/di/delivery_zones_di";
import { BannersProvider } from "../../features/banners/di/banners_di";
import { StorePagesProvider } from "../../features/store-pages/di/store_pages_di";
import { SettingsProvider } from "../../features/settings/di/settings_di";

/** Composition root for the admin app: one provider per feature. */
export function AdminProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SharedProvider>
        <ProductsProvider>
          <CategoriesProvider>
            <ReviewsProvider>
              <OrdersProvider>
                <AccountingProvider>
                  <DeliveryZonesProvider>
                    <BannersProvider>
                      <StorePagesProvider>
                        <SettingsProvider>
                          <MarketPreviewProvider>
                            {children}
                            <ShopToastHost />
                          </MarketPreviewProvider>
                        </SettingsProvider>
                      </StorePagesProvider>
                    </BannersProvider>
                  </DeliveryZonesProvider>
                </AccountingProvider>
              </OrdersProvider>
            </ReviewsProvider>
          </CategoriesProvider>
        </ProductsProvider>
      </SharedProvider>
    </QueryClientProvider>
  );
}
