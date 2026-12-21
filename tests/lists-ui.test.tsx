// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { signInFor } from "./session";

/**
 * LISTS on screen: a person makes a list, puts a product on it, and sends the list to the cart.
 */

function mount(hash: string) {
  cleanup();
  // A list is a saved thing that belongs to a person, so the app asks who is signed in first.
  signInFor(Storefront);
  history.replaceState(null, "", "/" + hash);
  render(<Storefront />);
}

beforeEach(() => {
  history.replaceState(null, "", "/");
  store.send("reset", store.snapshot());
  // jsdom has no dialog element, so the modal's own call is stubbed, as the other suites do.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

afterEach(cleanup);

describe("LISTS on screen", () => {
  it("LISTS makes a list and opens it", async () => {
    mount("#/lists");
    expect(screen.getByText("No lists yet.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("New list name"), {
      target: { value: "Weekly restock" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create list" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Weekly restock" })).toBeTruthy(),
    );
    expect(store.snapshot().lists[0].name).toBe("Weekly restock");
    expect(screen.getByText("This list is empty.")).toBeTruthy();
  });

  it("LISTS puts a product on a list from its page", async () => {
    mount("#/lists");
    fireEvent.change(screen.getByLabelText("New list name"), {
      target: { value: "Clinic kit" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create list" }));
    await waitFor(() => expect(store.snapshot().lists).toHaveLength(1));

    mount("#/product/D101");
    fireEvent.click(screen.getByRole("button", { name: "Add to list" }));
    fireEvent.click(await screen.findByRole("button", { name: "Clinic kit" }));
    await waitFor(() =>
      expect(store.snapshot().lists[0].items).toHaveLength(1),
    );
    expect(store.snapshot().lists[0].items[0].id).toBe("D101");
  });

  it("LISTS sends a whole list into the cart", async () => {
    mount("#/product/D104");
    fireEvent.click(screen.getByRole("button", { name: "Add to list" }));
    fireEvent.change(screen.getByLabelText("New list name"), {
      target: { value: "Handpieces" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create and add" }));
    await waitFor(() => expect(store.snapshot().lists).toHaveLength(1));

    const list = store.snapshot().lists[0];
    mount("#/lists/" + list.id);
    const before = store.snapshot().cart.reduce((sum, line) => sum + line.quantity, 0);
    fireEvent.click(screen.getByRole("button", { name: /Add list to cart/ }));
    const after = store.snapshot().cart.reduce((sum, line) => sum + line.quantity, 0);
    expect(after).toBe(before + 1);
  });
});
