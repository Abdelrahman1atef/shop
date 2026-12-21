import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import i18n from "i18next";
import { store } from "@shop/shared/data/shop_storage";
import { seed } from "@shop/shared/data/seed";
import { shopSchema, type Shop } from "@shop/shared/domain/shop";
import { apply } from "@shop/shared/data/shop_commands";
import { offerId } from "@shop/shared/domain/offers";
import { Storefront } from "../apps/customer-web/src/App";

/**
 * VARIANT-STOCK: a listing that counts its sizes says so on the page.
 *
 * A listing with sizes is several configurations of one thing, and "two mediums and no larges" is
 * a shelf, not a rounding error. The grid shows each size's own count, a size the shelf does not
 * hold cannot be chosen, and the cart refuses more of a size than that size holds — the same
 * answer on the page and in the store.
 */

/** D101's own listing, counting its shades: A2 is gone, A3 has three, A1 has two. */
function counting(overrides: Record<string, number> = {}): Shop {
  const shop = seed();
  const variantStock = { "Shade=A2": 0, "Shade=A3": 3, "Shade=A1": 2, ...overrides };
  shop.products = shop.products.map((product) =>
    product.id === "D101"
      ? {
          ...product,
          stock: 6,
          offers: [
            {
              id: offerId("D101", "kelancare-supply"),
              productId: "D101",
              supplier: "kelancare-supply",
              price: product.price,
              stock: 6,
              sku: "KE-101-01",
              status: "Published" as const,
              version: 1,
              variantStock,
            },
          ],
        }
      : product,
  );
  return shopSchema.parse(shop);
}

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

it("shows each size's own count and refuses the size the shelf does not hold", async () => {
  install(counting());
  mount("#/product/D101");
  // A2 is the default shade and it is gone, so the page says so and will not sell it.
  expect(
    await screen.findByText("This option is out of stock. Choose another one."),
  ).toBeTruthy();
  const gone = await screen.findByRole("radio", { name: "A2" }) as HTMLInputElement;
  expect(gone.disabled).toBe(true);
  expect(gone.getAttribute("aria-describedby")).toBeTruthy();
  const panel = within(await screen.findByRole("region", { name: "Product details" }));
  expect(
    (panel.getByRole("button", { name: "Out of stock" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  // A3 has three on the shelf, and the number is printed beside the shade.
  const open = await screen.findByRole("radio", { name: "A3" }) as HTMLInputElement;
  expect(open.disabled).toBe(false);
  fireEvent.click(open);
  expect(await screen.findByText("3")).toBeTruthy();
  expect(
    (
      within(
        await screen.findByRole("region", { name: "Product details" }),
      ).getByRole("button", { name: /Add to cart/ }) as HTMLButtonElement
    ).disabled,
  ).toBe(false);
});

it("adds the chosen size and never more of it than the shelf holds", async () => {
  install(counting());
  mount("#/product/D101");
  fireEvent.click(await screen.findByRole("radio", { name: "A3" }));
  fireEvent.click(
    within(await screen.findByRole("region", { name: "Product details" })).getByRole(
      "button",
      { name: /Add to cart/ },
    ),
  );
  await waitFor(async () => expect(store.snapshot().cart).toHaveLength(3));
  const line = store
    .snapshot()
    .cart.find((candidate) => candidate.options?.Shade === "A3");
  expect(line?.quantity).toBe(1);
  // The store refuses a fourth unit of a size that holds three.
  expect(() =>
    apply(store.snapshot(), {
      type: "quantity",
      id: "D101",
      offerId: offerId("D101", "kelancare-supply"),
      value: 4,
      options: { Shade: "A3", "Delivery format": "4 g syringe" },
    }),
  ).toThrow(/available quantity/);
  expect(() =>
    apply(store.snapshot(), {
      type: "quantity",
      id: "D101",
      offerId: offerId("D101", "kelancare-supply"),
      value: 1,
      options: { Shade: "A2", "Delivery format": "4 g syringe" },
    }),
  ).toThrow(/available quantity/);
});

it("keeps a listing without per-size counts selling every option it has", async () => {
  install(shopSchema.parse(seed()));
  mount("#/product/D101");
  // No counts on the listing: every shade is still choosable and nothing claims a number.
  expect(
    screen.queryByText("This option is out of stock. Choose another one."),
  ).toBeNull();
  for (const shade of ["A1", "A2", "A3"]) {
    expect(
      (await screen.findByRole("radio", { name: shade }) as HTMLInputElement).disabled,
    ).toBe(false);
  }
  expect(
    (
      within(
        await screen.findByRole("region", { name: "Product details" }),
      ).getByRole("button", { name: /Add to cart/ }) as HTMLButtonElement
    ).disabled,
  ).toBe(false);
});
