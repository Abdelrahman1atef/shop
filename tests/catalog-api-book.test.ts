// @vitest-environment node
import { expect, it } from "vitest";
import { suppliersFromCards } from "@shop/shared/state/catalog";
import { sortOrdersFor, defaultSortFor } from "../apps/customer-web/src/features/catalog/data/model/enums/collections";

/**
 * The seller a card's price comes from, and the sorts the API actually honours.
 *
 * A storefront reading the API holds no supplier book of its own, so the card's dispatch chip and
 * checkout's seller grouping had nothing to resolve a seller against. The card carries the seller
 * with its terms; this is the fold that puts it in the book. And the sort control used to offer
 * "Featured" and "Best selling", which the API answers with newest and with nothing - a label
 * doing something other than what it says.
 */

const seller = {
  id: "sup-a",
  name: "KelanCare Supply",
  ar: "كيلان كير سبلاي",
  initials: "KS",
  fee: 2500,
  prepDays: 1,
  rating: 4.5,
  area: "Cairo",
  returnWindowDays: 14,
  returnPolicy: "Unopened items in their original packaging.",
  returnPolicyAr: "المنتجات غير المفتوحة بغلافها الأصلي.",
  status: "ACTIVE" as const,
};

const card = {
  id: "p-1",
  name: "Filtek",
  nameEn: "Filtek",
  nameAr: "فيلتك",
  brand: "3M",
  categoryId: "restorative",
  priceFrom: 2400,
  offersCount: 1,
  inStock: true,
  imageKey: null,
  addedAt: "2027-01-01T10:00:00.000Z",
  offerId: "o-1",
  offerSupplierId: "sup-a",
  offerStock: 12,
  offerSupplier: seller,
};

it("folds the seller a card names into the store's book", () => {
  const book = suppliersFromCards([card]);
  expect(book).toHaveLength(1);
  expect(book[0].id).toBe("sup-a");
  expect(book[0].name).toBe("KelanCare Supply");
  expect(book[0].ar).toBe("كيلان كير سبلاي");
  expect(book[0].fee).toBe(2500);
  expect(book[0].prepDays).toBe(1);
  expect(book[0].returnWindowDays).toBe(14);
});

it("offers only the sorts the API honours", () => {
  expect(sortOrdersFor("api")).toEqual([
    "Newest",
    "Price low to high",
    "Price high to low",
  ]);
  expect(defaultSortFor("api")).toBe("Newest");
  // The demo store keeps its own editorial order and its sales figure.
  expect(sortOrdersFor("demo")).toContain("Featured");
  expect(sortOrdersFor("demo")).toContain("Best selling");
});
