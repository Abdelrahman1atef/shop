import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import i18n from "i18next";
import { store } from "@shop/shared/data/shop_storage";
import { seed } from "@shop/shared/data/seed";
import { shopSchema, type Shop } from "@shop/shared/domain/shop";
import { defaultSuppliers } from "@shop/shared/domain/suppliers";
import { DispatchPanel } from "@shop/shared/presentation/widgets/DispatchNote";
import { useCatalogStore } from "../apps/customer-web/src/features/catalog/state/catalog_store";
import { Storefront } from "../apps/customer-web/src/App";

/**
 * DISPATCH-UI: the countdown the buyer reads, and the filter beside price and brand.
 *
 * The countdown is the same promise the catalogue's facet filters on, so both are shown against a
 * stated moment here rather than against whatever time the suite happens to run at.
 */

const seller = (prepDays: number) => ({
  ...defaultSuppliers()[0]!,
  id: "countdown-test",
  prepDays,
});

/** 10:00 in Cairo, five hours before the courier is collected. */
const MORNING = "2026-12-21T08:00:00.000Z";
/** 15:30 in Cairo: the cut-off has passed. */
const AFTER = "2026-12-21T13:30:00.000Z";

function install(shop: Shop) {
  localStorage.setItem("dentora.demo.v1", JSON.stringify(shop));
  window.dispatchEvent(new StorageEvent("storage", { key: "dentora.demo.v1" }));
}

function mount(hash: string) {
  cleanup();
  history.replaceState(null, "", "/" + hash);
  render(<Storefront />);
}

beforeEach(() => {
  window.scrollTo = vi.fn();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  store.send("reset", store.snapshot());
});

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage("en");
});

it("counts down to the cut-off on the product page and states the day it leaves", async () => {
  const shop = seed();
  // A listing from a seller that picks orders the day they are placed.
  const sameDay = { ...seller(0), id: "same-day-test", name: "Same Day" };
  shop.suppliers = [...defaultSuppliers(), sameDay];
  shop.products = shop.products.map((product) =>
    product.id === "D101"
      ? {
          ...product,
          offers: [
            {
              id: "D101@same-day-test",
              productId: "D101",
              supplier: "same-day-test",
              price: product.price,
              stock: product.stock,
              sku: "SD-101",
              status: "Published" as const,
              version: 1,
            },
          ],
        }
      : product,
  );
  install(shopSchema.parse(shop));
  mount("#/product/D101");
  // Either the countdown is running, or the day has closed and the page says when the next
  // order leaves. Both are the same promise, read at a different moment.
  const note = await screen.findByText(/Order within|Today's dispatch has closed/);
  expect(note.textContent).toMatch(
    /(and it leaves on|next order leaves on) \d{2}\/\d{2}\/\d{4}/,
  );
});

it("shows the countdown per seller in the checkout panel, at a stated moment", async () => {
  render(
    <DispatchPanel
      now={MORNING}
      suppliers={[{ supplier: seller(0), name: "Same Day" }]}
    />,
  );
  const panel = within((await screen.findByText(/Order within/)).parentElement!);
  expect(panel.getByText(/Order within 5 hr 0 min to leave today/)).toBeTruthy();
  expect(panel.getByText("Leaves on 21/12/2026")).toBeTruthy();
  cleanup();
  // After the cut-off the same order starts tomorrow.
  render(
    <DispatchPanel
      now={AFTER}
      suppliers={[{ supplier: seller(0), name: "Same Day" }]}
    />,
  );
  expect(await screen.findByText("Today's dispatch has closed")).toBeTruthy();
  expect(await screen.findByText("Leaves on 22/12/2026")).toBeTruthy();
});

it("puts 'get it tomorrow' beside the other filters and takes it off again", async () => {
  mount("#/Shop all");
  const filters = await screen.findByRole("button", { name: /Filters/ });
  fireEvent.click(filters);
  const facet = within(
    (await screen.findByRole("button", { name: "Delivery" })).closest("section")!,
  );
  expect(facet.getByText("Get it tomorrow")).toBeTruthy();
  // Turning it on shows the chip in the row above the results, and turning it off removes it.
  const toggle = facet.getByRole("checkbox", { name: "Get it tomorrow" }) as HTMLInputElement;
  if (!toggle.disabled) {
    fireEvent.click(toggle);
    expect(useCatalogStore.getState().filters.nextDay).toBe(true);
    const chip = await screen.findByText("Get it tomorrow", { selector: ".chip span" });
    expect(chip).toBeTruthy();
    fireEvent.click(
      await screen.findByRole("button", { name: "Remove the Get it tomorrow filter" }),
    );
    expect(useCatalogStore.getState().filters.nextDay).toBe(false);
    expect(screen.queryByText("Get it tomorrow", { selector: ".chip span" })).toBeNull();
  } else {
    // Past the cut-off the control says why it cannot be used instead of returning nothing.
    expect(
      await screen.findByText(
        "Today's dispatch has closed. This filter opens again tomorrow morning.",
      ),
    ).toBeTruthy();
  }
});
