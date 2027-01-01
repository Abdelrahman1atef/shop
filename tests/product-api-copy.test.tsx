// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { store } from "@shop/shared/data/shop_storage";
import { productFromView } from "@shop/shared/state/catalog";
import type { Product } from "@shop/shared/domain/shop";
import { PurchaseSection } from "../apps/customer-web/src/features/product-details/presentation/sections/PurchaseSection";
import { ReviewsSection } from "../apps/customer-web/src/features/product-details/presentation/sections/ReviewsSection";

/**
 * What an API product says about itself, and what it must not claim.
 *
 * The catalogue API sends descriptionEn/descriptionAr and specs with every product read, and it
 * serves no reviews. A product page that drops the first two leaves a buyer reading a price with
 * nothing said about the product; one that fills the gap with "No reviews yet" asserts that
 * nobody reviewed it, which an empty review list does not mean.
 */

const view = {
  id: "D101",
  name: "Filtek Universal Composite",
  ar: "فيلتك يونيفرسال كومبوزيت",
  brand: "3M",
  categoryId: "D1",
  priceFrom: 2400,
  specs: ["Sealed pack", "Clinic grade"],
  description: "A universal composite for anterior and posterior restorations.",
  descriptionAr: "كومبوزيت متعدد الاستخدامات للترميمات الأمامية والخلفية.",
  version: 1,
  offers: [
    {
      id: "O1",
      productId: "D101",
      price: 2400,
      stock: 20,
      version: 1,
      supplier: { id: "S1" },
    },
  ],
} as unknown as Parameters<typeof productFromView>[0];

beforeEach(() => {
  vi.stubEnv("VITE_CATALOG_SOURCE", "api");
  store.send("reset", store.snapshot());
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const renderPage = (p: Product) =>
  render(
    <MemoryRouter>
      <PurchaseSection p={p} />
    </MemoryRouter>,
  );

it("carries the shop's own words and specs from the product read", () => {
  const p = productFromView(view);
  expect(p.description).toBe(view.description);
  expect(p.descriptionAr).toBe(view.descriptionAr);
  expect(p.specs).toEqual(["Sealed pack", "Clinic grade"]);
});

it("shows the description and the specs, and claims no rating it does not have", () => {
  renderPage(productFromView(view));
  expect(
    screen.getByText("A universal composite for anterior and posterior restorations."),
  ).toBeTruthy();
  expect(screen.getByText("Sealed pack")).toBeTruthy();
  expect(screen.getByText("Clinic grade")).toBeTruthy();
  // No rating line, no zero, and no claim that nobody reviewed it.
  expect(screen.queryByText("No reviews yet")).toBeNull();
  expect(screen.queryByText(/reviews from delivered orders/)).toBeNull();
});

it("says nothing about reviews in API mode, because it knows nothing about them", () => {
  const { container } = render(
    <MemoryRouter>
      <ReviewsSection product={productFromView(view)} />
    </MemoryRouter>,
  );
  expect(container.innerHTML).toBe("");
});

// The suite runs in English (tests/setup.ts), so this pins the ltr choice: the English
// description is what an English interface shows, and the Arabic one stays out of it.
it("shows the description in the interface's language, not both", () => {
  renderPage(productFromView({ ...view, descriptionAr: "كومبوزيت متعدد الاستخدامات." }));
  expect(screen.getByText("A universal composite for anterior and posterior restorations.")).toBeTruthy();
  expect(screen.queryByText("كومبوزيت متعدد الاستخدامات.")).toBeNull();
});
