import { describe, expect, it } from "vitest";
import {
  defaultChoice,
  groupCart,
  previewSchema,
  quote,
  samplePreview,
  subtotal,
} from "@shop/shared/features/market-preview/data/model/responses/market_preview";

/**
 * The marketplace preview screens were removed. Its data module is kept because the
 * unified-data-model branch migrates preview offers and orders from the same snapshot,
 * so the sample data and its schema still have to hold their shape.
 */
describe("marketplace preview data module", () => {
  it("quotes by supplier, shade, format and pack, collecting delivery only once per group", () => {
    const data = samplePreview();
    expect(previewSchema.safeParse(data).success).toBe(true);
    expect([0, 1, 2].map((i) => quote(data, defaultChoice(0, i)).total)).toEqual([
      91000, 89000, 89000,
    ]);
    data.cart.push({ choice: defaultChoice(4), quantity: 1, price: 15000 });
    const groups = groupCart(data);
    expect(groups.map((g) => subtotal(g.lines) + g.fee)).toEqual([71000, 89000]);
    expect(
      previewSchema.safeParse({
        ...data,
        cart: [{ ...data.cart[0], choice: { ...defaultChoice(), format: 99 } }],
      }).success,
    ).toBe(false);
  });
});
