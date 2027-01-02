import { expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CartTotals } from "@shop/shared/presentation/widgets/cart/CartTotals";
import type { CartLine } from "@shop/shared/domain/cart";

/**
 * Two fees, two lines, and a total the buyer can add up.
 *
 * The district's fee is named after the district it belongs to, it sits apart from the sellers'
 * delivery line, and the total is the two of them on top of the products.
 */
const lines = [
  { id: "p-a", offerId: "o-a", quantity: 1, price: 300000, name: "A", status: "Published", available: true, valid: true, limit: 99 },
  { id: "p-b", offerId: "o-b", quantity: 1, price: 179500, name: "B", status: "Published", available: true, valid: true, limit: 99 },
] as unknown as CartLine[];

it("shows the sellers' delivery and the district's fee as two lines above the total", () => {
  render(
    <CartTotals lines={lines} checkout fee={13000} districtFee={3500} district="المعادي" />,
  );
  const district = document.querySelector("[data-district-fee]");
  expect(district?.textContent).toContain("المعادي");
  expect(district?.textContent).toContain("35");
  // The sellers' line carries only the sellers' fees.
  expect(screen.getByText("Delivery fee").parentElement?.textContent).toContain("95");
  // ٤٬٧٩٥ + ٩٥ + ٣٥ = ٤٬٩٢٥
  expect(document.querySelector(".summary-amount")?.textContent).toContain("4,925");
});
