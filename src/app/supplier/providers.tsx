import type { ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../../core/query/query_client";
import { SharedProvider } from "../../shared/di/shared_di";
import { ShopToastHost } from "../../shared/presentation/widgets/ShopToastHost";
import { MarketPreviewProvider } from "../../features/market-preview/di/market_preview_di";
import { ProductsProvider } from "../../features/products/di/products_di";
import { CategoriesProvider } from "../../features/categories/di/categories_di";
import { ReviewsProvider } from "../../features/reviews/di/reviews_di";
import { AccountingProvider } from "../../features/accounting/di/accounting_di";
import { StorePagesProvider } from "../../features/store-pages/di/store_pages_di";

/** Composition root for the supplier app. */
export function SupplierProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SharedProvider>
        <ProductsProvider>
          <CategoriesProvider>
            <ReviewsProvider>
              <AccountingProvider>
                <StorePagesProvider>
                  <MarketPreviewProvider>
                    {children}
                    <ShopToastHost />
                  </MarketPreviewProvider>
                </StorePagesProvider>
              </AccountingProvider>
            </ReviewsProvider>
          </CategoriesProvider>
        </ProductsProvider>
      </SharedProvider>
    </QueryClientProvider>
  );
}
