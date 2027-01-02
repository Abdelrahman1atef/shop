import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StalePageNotice } from "../apps/customer-web/src/features/checkout/presentation/widgets/StalePageNotice";

/**
 * The buyer's way out of a stale tab, on the screen rather than in an instruction.
 */
it("offers the reload itself, and says retrying without it will be refused", () => {
  const reload = vi.fn();
  render(<StalePageNotice reload={reload} />);
  expect(screen.getByText(/This page is out of date/)).toBeTruthy();
  // Honest about the second press: the page still sends the old version.
  expect(screen.getByText(/refused again/)).toBeTruthy();
  // What a buyer actually hits after a reload: the cart stays, an unsaved address may not.
  expect(screen.getByText(/Your cart is kept/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Reload page" }));
  expect(reload).toHaveBeenCalledTimes(1);
});
