import { beforeEach, afterEach, expect, it } from "vitest";
import type { ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@shop/core/query/query_client";
import { ok } from "@shop/core/result/result";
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
import { ChangeQueueSection } from "@shop/shared/features/reviews/presentation/sections/ChangeQueueSection";
import { ProductsView } from "@shop/shared/features/products/presentation/views/ProductsView";
import { AccountingView } from "@shop/shared/features/accounting/presentation/views/AccountingView";
import { useProductsStore } from "@shop/shared/features/products/state/products_store";

type Fakes = { products?: unknown; reviews?: unknown; accounting?: unknown };

function mount(ui: ReactNode, fakes: Fakes = {}) {
  cleanup();
  render(
    <QueryClientProvider client={queryClient}>
      <SharedProvider>
        <ProductsProvider repository={fakes.products as never}>
          <CategoriesProvider>
            <ReviewsProvider repository={fakes.reviews as never}>
              <OrdersProvider>
                <AccountingProvider repository={fakes.accounting as never}>
                  <DeliveryZonesProvider>
                    <SettingsProvider>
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

const emptyReport = {
  orders: [],
  units: 0,
  gross: 0,
  amounts: { Processing: 0, Shipped: 0, Delivered: 0 },
  products: [],
  dates: [],
};

beforeEach(() => {
  store.send("reset", store.snapshot());
});
afterEach(cleanup);

it("EMPTY-STATES a supplier's reviews page shows their own submission, not 'nothing submitted'", async () => {
  const proposal = {
    id: "proposal-1",
    author: "nile-supply",
    rejection: undefined,
    change: {
      type: "category",
      item: {
        id: "cat-review-1",
        name: "Whitening",
        ar: "تبييض",
        image: 0,
        template: "Restorative",
        listed: true,
        version: 0,
      },
    },
  };
  mount(<ChangeQueueSection role="supplier" />, {
    reviews: { list: () => ok({ proposals: [proposal] }) },
  });
  await waitFor(() => expect(screen.getByText("Add category")).toBeTruthy());
  expect(
    screen.queryByText("You have not submitted any changes yet."),
  ).toBeNull();
});

it("EMPTY-STATES a supplier's reviews page keeps other suppliers' proposals out", async () => {
  // A proposal for a kind a supplier cannot submit belongs to another supplier's flow.
  const foreign = {
    id: "proposal-2",
    author: "cairo-dental",
    rejection: undefined,
    change: {
      type: "page",
      page: "about",
      language: "en",
      previous: { title: "About", intro: "a", body: "b" },
      copy: { title: "About us", intro: "a", body: "b" },
    },
  };
  mount(<ChangeQueueSection role="supplier" />, {
    reviews: { list: () => ok({ proposals: [foreign] }) },
  });
  await waitFor(() =>
    expect(
      screen.getByText("You have not submitted any changes yet."),
    ).toBeTruthy(),
  );
});

it("EMPTY-STATES a store with no sales says so, and does not blame filters it never had", async () => {
  mount(<AccountingView role="admin" />, {
    accounting: { report: () => ok(emptyReport) },
  });
  await waitFor(() => expect(screen.getByText("No sales yet.")).toBeTruthy());
  expect(screen.queryByText("No sales match these filters.")).toBeNull();
  // The filter row keeps its own clear action; the empty panel adds none.
  expect(screen.getAllByRole("button", { name: "Clear filters" })).toHaveLength(
    1,
  );
});

it("EMPTY-STATES an empty owner tab is a narrowed list, not an empty store", async () => {
  useProductsStore.setState({
    owner: "admin",
    status: "All",
    query: "",
    page: 0,
  });
  mount(<ProductsView role="admin" />, {
    products: { list: () => ok({ products: [], total: 0 }) },
  });
  await waitFor(() =>
    expect(screen.getByText("No products match these filters.")).toBeTruthy(),
  );
  expect(screen.queryByText("No products yet.")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await waitFor(() => expect(useProductsStore.getState().owner).toBe("all"));
});
