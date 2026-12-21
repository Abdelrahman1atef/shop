// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { signInFor } from "./session";

/**
 * BUY-AGAIN on screen: the home row offers what this person bought, the order detail offers each
 * line, and a line whose seller has withdrawn it says so instead of offering something else.
 */

function mount(hash: string) {
  cleanup();
  // The order page is behind the session: what this person bought is read as them.
  signInFor(Storefront);
  history.replaceState(null, "", "/" + hash);
  render(<Storefront />);
}

afterEach(cleanup);

describe("BUY-AGAIN on screen", () => {
  it("BUY-AGAIN the home page offers a purchase back and puts it in the cart", async () => {
    mount("");
    expect(await screen.findByRole("heading", { name: "Buy again" })).toBeTruthy();
    const before = store.snapshot().cart.length;
    fireEvent.click(screen.getAllByRole("button", { name: "Buy again" })[0]);
    expect(store.snapshot().cart.length).toBe(before + 1);
  });

  it("BUY-AGAIN the order detail offers every line that can be bought again", async () => {
    mount("#/orders/1048");
    // The order detail is its own chunk: its lines arrive with it.
    await screen.findAllByRole("button", { name: "Buy again" });
    const buttons = screen.getAllByRole("button", { name: "Buy again" });
    expect(buttons.length).toBeGreaterThan(0);
    const before = store.snapshot().cart;
    fireEvent.click(buttons[0]);
    const after = store.snapshot().cart;
    // The same offer goes back: either a new line, or more of the line already holding it.
    expect(after.length + after.reduce((sum, line) => sum + line.quantity, 0)).toBe(
      before.length + before.reduce((sum, line) => sum + line.quantity, 0) + 1,
    );
  });

  it("BUY-AGAIN a withdrawn offer is named as gone, not swapped for another seller", async () => {
    mount("#/orders/1048");
    const offered = (await screen.findAllByRole("button", { name: "Buy again" })).length;
    cleanup();
    const order = store.snapshot().orders.find((row) => row.id === "1048")!;
    const product = store
      .snapshot()
      .products.find((row) => row.id === order.items[0].id)!;
    store.send(
      {
        type: "visibility",
        role: "admin",
        target: { id: product.id, version: product.version },
      },
      store.snapshot(),
    );
    mount("#/orders/1048");
    // The withdrawn line lost its button and now says why; the other lines still offer theirs.
    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: "Buy again" })).toHaveLength(offered - 1),
    );
    expect(screen.getAllByText(/No longer sold/).length).toBeGreaterThan(0);
  });
});
