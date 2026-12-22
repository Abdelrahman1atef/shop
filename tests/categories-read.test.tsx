import { afterEach, beforeEach, expect, it } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { ok, err } from "@shop/core/result/result";
import { failure } from "@shop/core/result/failure";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { forgetReads } from "@shop/core/query/read";
import {
  fetchCategories,
  setCategoriesTransport,
  useCategories,
} from "@shop/shared/state/categories";

/**
 * F2.1, the screen half: the catalogue's filter list is the API's categories, and the store's own
 * list is what a person still sees when the API cannot answer. The fallback is the point of the
 * test — a failed read must not empty the navigation.
 */

const apiCategory = {
  id: "api-only-category",
  parentId: null,
  name: "API Only Category",
  nameEn: "API Only Category",
  nameAr: "تصنيف من الخادم",
  imageKey: null,
  listed: true,
  version: 1,
  sortOrder: 1,
  children: [],
};

beforeEach(() => {
  history.replaceState({}, "", "/#/Shop%20all");
  window.scrollTo = () => {};
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  store.send("reset", store.snapshot());
  forgetReads();
});

afterEach(() => {
  setCategoriesTransport(null);
  cleanup();
});

function transport(answer: "ok" | "fail") {
  setCategoriesTransport({
    get: async () =>
      answer === "ok"
        ? ok({ language: "en" as const, items: [apiCategory] })
        : err(failure("unavailable", "Categories are unavailable.")),
    post: async () => err(failure("unavailable", "Not used.")),
    put: async () => err(failure("unavailable", "Not used.")),
    patch: async () => err(failure("unavailable", "Not used.")),
    delete: async () => err(failure("unavailable", "Not used.")),
  } as never);
}

it("CATEGORIES-READ maps an API row onto the shape the screens already use", async () => {
  transport("ok");
  const rows = await fetchCategories("en");
  expect(rows).not.toBeNull();
  expect(rows?.[0].id).toBe("api-only-category");
  expect(rows?.[0].name).toBe("API Only Category");
  expect(rows?.[0].ar).toBe("تصنيف من الخادم");
  expect(rows?.[0].listed).toBe(true);
  // No image on the row: the placeholder slot the screens already draw.
  expect(rows?.[0].image).toBe(0);
});

it("CATEGORIES-READ answers nothing rather than throwing when the API cannot answer", async () => {
  transport("fail");
  expect(await fetchCategories("en")).toBeNull();
});

it("CATEGORIES-READ gives a screen the API's categories when it answers", async () => {
  transport("ok");
  const { result } = renderHook(() => useCategories("en"));
  await waitFor(() => expect(result.current.from).toBe("api"));
  expect(result.current.categories[0].id).toBe("api-only-category");
});

it("CATEGORIES-READ keeps the store's own list when the API cannot answer", async () => {
  transport("fail");
  const { result } = renderHook(() => useCategories("en"));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.from).toBe("demo");
  expect(result.current.categories.length).toBeGreaterThan(0);
  expect(result.current.categories[0].name).toBe("Restorative");
});
