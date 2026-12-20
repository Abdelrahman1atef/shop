import { beforeEach, afterEach, expect, it } from "vitest";
import type { ReactNode } from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@shop/core/query/query_client";
import { err } from "@shop/core/result/result";
import { toFailure } from "@shop/core/result/error_handler";
import { SharedProvider } from "@shop/shared/di/shared_di";
import { ShopGate } from "@shop/shared/presentation/widgets/ShopGate";
import { store } from "@shop/shared/data/shop_storage";
import { ProductsProvider } from "@shop/shared/features/products/di/products_di";
import { CategoriesProvider } from "@shop/shared/features/categories/di/categories_di";
import { ReviewsProvider } from "@shop/shared/features/reviews/di/reviews_di";
import { OrdersProvider } from "@shop/shared/features/orders/di/orders_di";
import { AccountingProvider } from "@shop/shared/features/accounting/di/accounting_di";
import { DeliveryZonesProvider } from "../apps/admin-web/src/features/delivery-zones/di/delivery_zones_di";
import { SettingsProvider } from "../apps/admin-web/src/features/settings/di/settings_di";
import { ProductsView } from "@shop/shared/features/products/presentation/views/ProductsView";
import { PromotionsSection } from "@shop/shared/features/products/presentation/sections/PromotionsSection";
import { CategoryManagerView } from "@shop/shared/features/categories/presentation/views/CategoryManagerView";
import { ChangeQueueSection } from "@shop/shared/features/reviews/presentation/sections/ChangeQueueSection";
import { OrderBoardSection } from "@shop/shared/features/orders/presentation/sections/OrderBoardSection";
import { DeliveryZonesView } from "../apps/admin-web/src/features/delivery-zones/presentation/views/DeliveryZonesView";
import { AccountingView } from "@shop/shared/features/accounting/presentation/views/AccountingView";
import { SettingsView } from "../apps/admin-web/src/features/settings/presentation/views/SettingsView";

/** A repository that never answers, so the screen stays in its loading case. */
const pending = (method: string) =>
  ({ [method]: () => new Promise(() => undefined) }) as never;

/** A repository that fails, so the screen shows its failure case. */
const failing = (method: string) =>
  ({ [method]: () => err(toFailure(new Error("boom"))) }) as never;

type Fakes = {
  products?: unknown;
  categories?: unknown;
  reviews?: unknown;
  orders?: unknown;
  accounting?: unknown;
  deliveryZones?: unknown;
  settings?: unknown;
};

function mount(ui: ReactNode, fakes: Fakes) {
  cleanup();
  render(
    <QueryClientProvider client={queryClient}>
      <SharedProvider>
        <ProductsProvider repository={fakes.products as never}>
          <CategoriesProvider repository={fakes.categories as never}>
            <ReviewsProvider repository={fakes.reviews as never}>
              <OrdersProvider repository={fakes.orders as never}>
                <AccountingProvider repository={fakes.accounting as never}>
                  <DeliveryZonesProvider
                    repository={fakes.deliveryZones as never}
                  >
                    <SettingsProvider repository={fakes.settings as never}>
                      <ShopGate>
                        <MemoryRouter>{ui}</MemoryRouter>
                      </ShopGate>
                    </SettingsProvider>
                  </DeliveryZonesProvider>
                </AccountingProvider>
              </OrdersProvider>
            </ReviewsProvider>
          </CategoriesProvider>
        </ProductsProvider>
      </SharedProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  store.send("reset", store.snapshot());
});
afterEach(cleanup);

/** One row per screen: how it is mounted, the repository it reads and its empty copy. */
const screens: {
  name: string;
  ui: ReactNode;
  fakes: (repository: unknown) => Fakes;
  empty: string;
}[] = [
  {
    name: "products",
    ui: <ProductsView role="admin" />,
    fakes: (products) => ({ products }),
    empty: "No products yet.",
  },
  {
    name: "packages",
    ui: <PromotionsSection role="admin" edit={() => undefined} />,
    fakes: (products) => ({ products }),
    empty: "No products yet.",
  },
  {
    name: "categories",
    ui: <CategoryManagerView role="admin" />,
    fakes: (categories) => ({ categories }),
    empty: "No categories yet.",
  },
  {
    name: "change queue",
    ui: <ChangeQueueSection role="admin" />,
    fakes: (reviews) => ({ reviews }),
    empty: "No store changes to review.",
  },
  {
    name: "order board",
    ui: <OrderBoardSection />,
    fakes: (orders) => ({ orders }),
    empty: "No orders at this stage.",
  },
  {
    name: "delivery zones",
    ui: <DeliveryZonesView />,
    fakes: (deliveryZones) => ({ deliveryZones }),
    empty: "No locations here yet.",
  },
  {
    name: "accounting",
    ui: <AccountingView role="admin" />,
    fakes: (accounting) => ({ accounting }),
    empty: "No sales match these filters.",
  },
  {
    name: "settings",
    ui: <SettingsView />,
    fakes: (settings) => ({ settings }),
    empty: "Store accent color",
  },
];

const method: Record<string, string> = {
  products: "list",
  categories: "list",
  reviews: "list",
  orders: "list",
  deliveryZones: "list",
  accounting: "report",
  settings: "read",
};

for (const view of screens) {
  const key = Object.keys(view.fakes(undefined))[0];

  it(`STAFF-STATES ${view.name} holds its layout while loading and shows no empty copy`, async () => {
    mount(view.ui, view.fakes(pending(method[key])));
    await waitFor(() =>
      expect(document.querySelector(".skeleton")).toBeTruthy(),
    );
    // The point of the loading case: an empty message would be a claim about data
    // that has not arrived.
    expect(screen.queryByText(view.empty)).toBeNull();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it(`STAFF-STATES ${view.name} shows a failure with a retry instead of an empty list`, async () => {
    mount(view.ui, view.fakes(failing(method[key])));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy(),
    );
    expect(screen.queryByText(view.empty)).toBeNull();
    expect(document.querySelector(".skeleton")).toBeNull();
  });
}
