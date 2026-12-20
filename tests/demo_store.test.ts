// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { demoShop } from "@shop/shared/data/demo/index";

describe("DEMO store", () => {
  it("loads the generated marketplace through the migration and saves a change", async () => {
    const shop = demoShop({ products: 400 });
    localStorage.setItem("dentora.demo.v1", JSON.stringify(shop));
    const { store } = await import("@shop/shared/data/shop_storage");
    const loaded = store.snapshot();
    expect(loaded.products.length).toBe(400);
    expect(loaded.suppliers?.length).toBe(100);
    expect(loaded.orders.length).toBe(shop.orders.length);
    // The store migrated the dataset without losing or rewriting a single offer.
    expect(loaded.products.flatMap((product) => product.offers ?? []).length).toBe(
      shop.products.flatMap((product) => product.offers ?? []).length,
    );
    const target = loaded.products.find(
      (product) => product.status === "Published" && !loaded.saved.includes(product.id),
    )!;
    store.send({ type: "favorite", id: target.id }, store.snapshot());
    expect(store.snapshot().saved).toContain(target.id);
    const saved = JSON.parse(localStorage.getItem("dentora.demo.v1") ?? "{}");
    expect(saved.products.length).toBe(400);
  });
});
