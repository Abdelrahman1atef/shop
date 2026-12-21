import type { ReactNode } from "react";
import ar from "@shop/core/i18n/ar.management.json";
import { registerArabic } from "@shop/core/i18n";

registerArabic(ar);
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@shop/core/query/query_client";
import { SharedProvider } from "@shop/shared/di/shared_di";
import { ShopToastHost } from "@shop/shared/presentation/widgets/ShopToastHost";
import { ProductsProvider } from "@shop/shared/features/products/di/products_di";
import { CategoriesProvider } from "@shop/shared/features/categories/di/categories_di";
import { ReviewsProvider } from "@shop/shared/features/reviews/di/reviews_di";
import { OrdersProvider } from "@shop/shared/features/orders/di/orders_di";
import { AccountingProvider } from "@shop/shared/features/accounting/di/accounting_di";
import { DeliveryZonesProvider } from "./features/delivery-zones/di/delivery_zones_di";
import { StorePagesProvider } from "@shop/shared/features/store-pages/di/store_pages_di";
import { SettingsProvider } from "./features/settings/di/settings_di";
import { HomePageProvider } from "./features/home-page/di/home_page_di";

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
                      <StorePagesProvider>
                        <SettingsProvider>
                          <HomePageProvider>
                            {children}
                            <ShopToastHost />
                          </HomePageProvider>
                        </SettingsProvider>
                      </StorePagesProvider>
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
