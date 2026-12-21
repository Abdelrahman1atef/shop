import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import { apply, ShopError } from "@shop/shared/data/shop_commands";
import { shopSchema, type Details } from "@shop/shared/domain/shop";
import { defaultHome, homeSection, pickedInOrder } from "@shop/shared/domain/home";
import { defaultPolicyPages, pageIds, isPage } from "@shop/shared/domain/content";
import { defaultSuppliers } from "@shop/shared/domain/suppliers";

const photo = "data:image/webp;base64,ZmFrZQ==";
const row = (shop: ReturnType<typeof seed>, id: "hero" | "categories" | "bestSellers") =>
  homeSection(shop.home, id);

describe("ADMIN home page", () => {
  it("ships with every row, in the storefront's order", () => {
    const shop = seed();
    expect(shop.home.sections.map((s) => s.id)).toEqual([
      "hero",
      "categories",
      "recentlyViewed",
      "buyAgain",
      "followedSellers",
      "bestSellers",
    ]);
    expect(shop.home.sections.every((s) => s.visible)).toBe(true);
    expect(shopSchema.parse(shop)).toEqual(shop);
  });

  it("lets an admin hide a row, rename it and size it, and refuses a stale save", () => {
    const shop = seed();
    const categories = row(shop, "categories");
    const next = apply(shop, {
      type: "homeSection",
      role: "admin",
      section: {
        ...categories,
        visible: false,
        title: { en: "Our shelves", ar: "أرففنا" },
        limit: 4,
      },
    });
    const saved = row(next, "categories");
    expect(saved.visible).toBe(false);
    expect(saved.title).toEqual({ en: "Our shelves", ar: "أرففنا" });
    expect(saved.limit).toBe(4);
    expect(saved.version).toBe(categories.version + 1);
    // The same edit, saved twice from an old form, is refused rather than applied twice.
    expect(() =>
      apply(next, { type: "homeSection", role: "admin", section: categories }),
    ).toThrow(ShopError);
  });

  it("curates what a row shows and drops a pick that no longer exists", () => {
    const shop = seed();
    const [first, second] = shop.categories;
    const next = apply(shop, {
      type: "homeSection",
      role: "admin",
      section: { ...row(shop, "categories"), categories: [second.id, first.id] },
    });
    expect(row(next, "categories").categories).toEqual([second.id, first.id]);
    const listed = next.categories.filter((category) => category.listed);
    expect(pickedInOrder([second.id, first.id], listed).map((c) => c.id)).toEqual([
      second.id,
      first.id,
    ]);
    expect(pickedInOrder(["cat-gone"], listed)).toEqual([]);
    expect(() =>
      apply(shop, {
        type: "homeSection",
        role: "admin",
        section: { ...row(shop, "categories"), categories: ["cat-gone"] },
      }),
    ).toThrow(ShopError);
  });

  it("picks products into the best-sellers row and reorders the rows", () => {
    const shop = seed();
    const picks = shop.products.slice(0, 3).map((product) => product.id);
    const picked = apply(shop, {
      type: "homeSection",
      role: "admin",
      section: { ...row(shop, "bestSellers"), products: picks },
    });
    expect(row(picked, "bestSellers").products).toEqual(picks);
    const moved = apply(picked, {
      type: "moveHomeSection",
      role: "admin",
      id: "bestSellers",
      step: -1,
    });
    const order = moved.home.sections.map((section) => section.id);
    expect(order.indexOf("bestSellers")).toBe(order.indexOf("followedSellers") - 1);
  });

  it("keeps the home page out of a supplier's reach", () => {
    const shop = seed();
    expect(() =>
      apply(shop, {
        type: "homeSection",
        role: "supplier",
        section: row(shop, "categories"),
      } as never),
    ).toThrow(ShopError);
    expect(() =>
      apply(shop, {
        type: "moveHomeSection",
        role: "supplier",
        id: "hero",
        step: 1,
      } as never),
    ).toThrow(ShopError);
  });

  it("defaults a stored snapshot that predates the composer", () => {
    const { home, ...rest } = seed();
    expect(home).toBeTruthy();
    const parsed = shopSchema.parse(rest as never);
    expect(parsed.home).toEqual(defaultHome());
  });
});

describe("ADMIN policy pages", () => {
  it("carries the return policy and the delivery time as real pages", () => {
    expect(pageIds).toContain("returns");
    expect(pageIds).toContain("delivery");
    expect(isPage("returns")).toBe(true);
    expect(isPage("hero")).toBe(false);
    const shop = seed();
    expect(shop.pages.returns.ar.title).toBe("سياسة الاسترجاع");
    expect(shop.pages.delivery.en.title).toBe("Delivery time");
    const edited = apply(shop, {
      type: "page",
      role: "admin",
      page: "returns",
      language: "en",
      previous: shop.pages.returns.en,
      copy: {
        title: "Returns",
        intro: "Thirty days, unopened only.",
        body: "Send it back within thirty days.",
      },
    });
    expect(edited.pages.returns.en.title).toBe("Returns");
  });

  it("defaults both pages for a snapshot that predates them", () => {
    const pages = seed().pages;
    const older = {
      about: pages.about,
      privacy: pages.privacy,
      hero: pages.hero,
      endo: pages.endo,
      gloves: pages.gloves,
    };
    const parsed = shopSchema.parse({ ...seed(), pages: older } as never);
    expect(parsed.pages.returns).toEqual(defaultPolicyPages().returns);
    expect(parsed.pages.delivery).toEqual(defaultPolicyPages().delivery);
  });
});

describe("ADMIN supplier terms", () => {
  it("edits the preparation time, the return window and the policy", () => {
    const shop = seed();
    const supplier = defaultSuppliers()[0];
    const next = apply(shop, {
      type: "supplier",
      role: "admin",
      supplier: {
        ...supplier,
        prepDays: 4,
        returnWindowDays: 30,
        returnPolicy: "Unopened items within 30 days of delivery.",
      },
    });
    const saved = next.suppliers!.find((row) => row.id === supplier.id)!;
    expect(saved.prepDays).toBe(4);
    expect(saved.returnWindowDays).toBe(30);
    // The return command enforces the window it just stored.
    expect(() =>
      apply(next, {
        type: "supplier",
        role: "admin",
        supplier: { ...supplier, returnWindowDays: 91 },
      }),
    ).toThrow(ShopError);
    expect(() =>
      apply(next, { type: "supplier", role: "supplier", supplier } as never),
    ).toThrow(ShopError);
  });
});

describe("ADMIN photo rule", () => {
  const data: Details = {
    name: "New mask",
    brand: "Sample",
    category: "Disposables",
    price: 12099,
    stock: 2,
    image: 10,
  };
  it("refuses a new listing that carries a sample image", () => {
    expect(() =>
      apply(seed(), { type: "save", role: "admin", data }),
    ).toThrow(/photo/);
  });
  it("accepts a new listing with an uploaded photo", () => {
    const next = apply(seed(), {
      type: "save",
      role: "supplier",
      data: { ...data, image: photo },
    });
    expect(next.products[0].image).toBe(photo);
  });
  it("still edits a listing that predates the rule", () => {
    const shop = seed();
    const product = shop.products.find((row) => row.status === "Published")!;
    expect(typeof product.image).toBe("number");
    const next = apply(shop, {
      type: "save",
      role: "admin",
      existing: product,
      data: { ...product, stock: 3 },
    });
    expect(next.products.find((row) => row.id === product.id)?.stock).toBe(3);
  });
  it("refuses a new category that carries a sample image", () => {
    const shop = seed();
    expect(() =>
      apply(shop, {
        type: "category",
        role: "admin",
        item: {
          id: `cat-${crypto.randomUUID()}`,
          name: "Cosmetic",
          ar: "تجميل",
          image: 0,
          template: "Restorative",
          listed: true,
          version: 0,
        },
      }),
    ).toThrow(/image/);
  });
});
