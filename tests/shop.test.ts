import { describe, expect, it } from "vitest";
import { seed } from "@shop/shared/data/seed";
import {
  parsePrice,
  shopSchema,
  total,
  type Details,
} from "@shop/shared/domain/shop";
import { apply, ShopError } from "@shop/shared/data/shop_commands";
const data: Details = {
  name: "New mask",
  stock: 2,
  price: 12099,
  brand: "Sample",
  category: "Disposables",
  image: 10,
};
const submit = { type: "save", role: "supplier", data } as const;
describe("Demo catalog", () => {
  it("validates the seed and parses decimal prices exactly", () => {
    expect(shopSchema.parse(seed())).toEqual(seed());
    expect(parsePrice("1.09")).toBe(109);
    expect(parsePrice("0.10")).toBe(10);
    expect(parsePrice("2.003")).toBe(0);
  });
  it("keeps new submissions private and rejects stale or repeated approvals", () => {
    const pending = apply(seed(), submit);
    const target = pending.products[0];
    expect(target.status).toBe("Pending");
    const approve = {
      type: "review",
      role: "admin",
      target,
      approve: true,
    } as const;
    const result = apply(pending, approve);
    expect(result.products[0].status).toBe("Published");
    expect(() => apply(result, approve)).toThrow(ShopError);
    expect(
      apply(result, { ...submit, existing: result.products[0] }).products[0]
        .status,
    ).toBe("Pending");
  });
  it("refuses review, visibility and settings from a supplier role", () => {
    const pending = apply(seed(), submit);
    const target = pending.products[0];
    expect(() =>
      apply(pending, {
        type: "review",
        role: "supplier",
        target,
        approve: true,
      }),
    ).toThrow(ShopError);
    expect(() =>
      apply(pending, { type: "visibility", role: "supplier", target }),
    ).toThrow(ShopError);
    expect(() =>
      apply(pending, {
        type: "setting",
        role: "supplier",
        key: "review",
        value: false,
      }),
    ).toThrow(ShopError);
  });
  it("allows correction after rejection", () => {
    const pending = apply(seed(), submit);
    const rejected = apply(pending, {
      type: "review",
      role: "admin",
      target: pending.products[0],
      approve: false,
      note: "Change name",
    });
    expect(rejected.products[0].note).toBe("Change name");
    const edit = apply(rejected, { ...submit, existing: rejected.products[0] });
    expect(edit.products[0].note).toBeUndefined();
    expect(edit.products[0].status).toBe("Pending");
  });
  it("allows automatic publishing while retaining the existing queue", () => {
    const shop = apply(seed(), {
      type: "setting",
      role: "admin",
      key: "review",
      value: false,
    });
    const result = apply(shop, submit);
    expect(result.products[0].status).toBe("Published");
    expect(result.products.filter((p) => p.status === "Pending")).toHaveLength(
      2,
    );
  });
  it("pauses submissions and edits while admin can still publish", () => {
    const shop = apply(seed(), {
      type: "setting",
      role: "admin",
      key: "submissions",
      value: false,
    });
    expect(() => apply(shop, submit)).toThrow(ShopError);
    expect(() =>
      apply(shop, { ...submit, existing: shop.products[0] }),
    ).toThrow(ShopError);
    expect(apply(shop, { ...submit, role: "admin" }).products[0].status).toBe(
      "Published",
    );
  });
  it("blocks foreign, hidden and invalid edits", () => {
    const shop = seed();
    expect(() =>
      apply(shop, {
        ...submit,
        existing: shop.products.find((p) => p.owner === "admin"),
      }),
    ).toThrow(ShopError);
    expect(() =>
      apply(shop, { ...submit, data: { ...data, price: 0 } }),
    ).toThrow(ShopError);
    const target = shop.products.find(
      (p) => p.owner === "supplier" && p.status === "Published",
    )!;
    const hidden = apply(shop, { type: "visibility", role: "admin", target });
    expect(() =>
      apply(hidden, {
        ...submit,
        existing: hidden.products.find((p) => p.id === target.id),
      }),
    ).toThrow(ShopError);
  });
});
describe("Demo orders", () => {
  const checkout = {
    type: "checkout",
    date: "2026-12-19",
    remember: true,
    delivery: {
      recipient: "Sara",
      phone: "01000000000",
      city: "Cairo",
      district: "Maadi",
      address: "12 Nile Street",
      notes: "",
    },
  } as const;
  it("updates stock and snapshots item prices once", () => {
    const shop = apply(seed(), checkout);
    expect(total(shop.orders[0].items)).toBe(150000);
    expect(shop.products.find((p) => p.id === "D101")?.stock).toBe(31);
    expect(() => apply(shop, checkout)).toThrow(ShopError);
    const edit = apply(shop, {
      ...submit,
      role: "admin",
      existing: shop.products.find((p) => p.id === "D101"),
    });
    expect(total(edit.orders[0].items)).toBe(150000);
  });
  it("prevents overselling or partially processing an unavailable cart", () => {
    const shop = seed();
    expect(() =>
      apply(shop, { type: "quantity", id: "D101", value: 33 }),
    ).toThrow(ShopError);
    const hidden = apply(shop, {
      type: "visibility",
      role: "admin",
      target: shop.products.find((p) => p.id === "D103")!,
    });
    expect(() => apply(hidden, checkout)).toThrow(ShopError);
    expect(hidden.products.find((p) => p.id === "D101")?.stock).toBe(32);
  });
  it("does not advance orders twice from a stale screen", () => {
    const action = {
      type: "advance",
      role: "admin",
      date: "2026-12-19T01:00:00.000Z",
      id: "1048",
      stage: "Processing",
    } as const;
    const shipped = apply(seed(), action);
    expect(shipped.orders[0].stage).toBe("Shipped");
    expect(() => apply(shipped, action)).toThrow(ShopError);
  });
});
