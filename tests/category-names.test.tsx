import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import i18n from "i18next";
import { Admin } from "../apps/admin-web/src/App";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { seed } from "@shop/shared/data/seed";
import { signInFor } from "./session";

/**
 * CATEGORY-NAMES: a category is named once, in the language being read.
 *
 * The admin's category card printed the other language under the name, so an Arabic card carried
 * a Latin line beneath it. A name is one name: the reader's. The other language lives in the
 * editor, where both are edited side by side.
 */

beforeEach(() => {
  history.replaceState(null, "", "/");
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

it("names a category once in the admin, in the language being read", async () => {
  const category = seed().categories[0]!;
  history.replaceState(null, "", "/#/categories");
  signInFor(Admin);
  render(<Admin />);
  // English first: the Latin name, and no Arabic line under it.
  const english = (await screen.findByRole("heading", { name: category.name })).closest(
    "article",
  )!;
  expect(within(english).queryByText(category.ar)).toBeNull();
  cleanup();
});

it("shows the Arabic name alone on an Arabic category card", async () => {
  await i18n.changeLanguage("ar");
  const category = seed().categories[0]!;
  history.replaceState(null, "", "/#/categories");
  signInFor(Admin);
  render(<Admin />);
  const arabic = (await screen.findByRole("heading", { name: category.ar })).closest(
    "article",
  )!;
  // The Latin name is nowhere on the card: no subtitle, no second line.
  expect(within(arabic).queryByText(category.name)).toBeNull();
  expect(arabic.textContent).not.toContain(category.name);
});

it("names the storefront's category rows and the catalogue's facets once each", async () => {
  await i18n.changeLanguage("ar");
  history.replaceState(null, "", "/#/");
  render(<Storefront />);
  // The home page's category row: the Arabic name, and no Latin line under the tile.
  const tile = await screen.findByRole("button", { name: seed().categories[0]!.ar });
  expect(tile.textContent).not.toContain(seed().categories[0]!.name);
  cleanup();
  // The catalogue's own category facet, opened from the toolbar.
  history.replaceState(null, "", "/#/Shop all");
  render(<Storefront />);
  fireEvent.click(await screen.findByRole("button", { name: /الفلاتر/ }));
  const facet = within(
    (await screen.findByRole("button", { name: /^القسم/ })).closest("section")!,
  );
  // The option carries its count beside the name, so match on the name it starts with.
  const option = facet.getByRole("radio", {
    name: new RegExp("^" + seed().categories[0]!.ar),
  });
  expect(option.textContent).not.toContain(seed().categories[0]!.name);
});
