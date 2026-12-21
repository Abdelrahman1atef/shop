import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { Admin } from "../apps/admin-web/src/App";
import { Supplier } from "../apps/supplier-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { routeNames } from "@shop/core/router/route_names";
import { uploadPhoto } from "./photo";
import { signInFor } from "./session";

/**
 * The two supplier/admin surfaces this branch changes: the supplier portal no longer carries a
 * store-pages screen, and both staff apps can create a package from the packages screen, which
 * until now offered only "New bundle".
 *
 * A package is one product sold in packs (`offer.packSize` from `product.pack`), a bundle is a
 * set of offers, so the package flow opens the product editor on a new record with the pack
 * fields already on rather than inventing a third editor.
 */

const root = resolve(__dirname, "..");

function mount(App: typeof Admin) {
  cleanup();
  signInFor(App);
  render(<App />);
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const fill = (name: string, value: string) =>
  fireEvent.change(screen.getByRole("textbox", { name }), { target: { value } });
const choose = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });

beforeEach(() => {
  history.replaceState(null, "", "/");
  window.scrollTo = vi.fn();
  localStorage.removeItem("dentora.theme");
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  store.send("reset", store.snapshot());
});
afterEach(cleanup);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "node_modules" || entry.name === "dist") return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : [path];
  });
}

it("takes the store-pages screen out of the supplier and keeps the admin's", () => {
  mount(Supplier);
  expect(screen.queryByRole("button", { name: "Store pages" })).toBeNull();
  // The other supplier tabs are untouched, so this is a removal and not a broken layout.
  for (const tab of ["Overview", "Products", "Packages & offers", "Categories"])
    expect(button(tab)).toBeTruthy();

  // An old bookmark lands on the app's fallback instead of a screen that no longer exists.
  history.replaceState(null, "", "/#/store-pages");
  mount(Supplier);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
    "Supplier overview",
  );

  // The admin keeps its own store pages editor.
  history.replaceState(null, "", "/");
  mount(Admin);
  click("Store pages");
  expect(button("Publish changes")).toBeTruthy();
  expect(button("Privacy policy")).toBeTruthy();
});

it("leaves nothing in the tree pointing at the supplier's removed route", () => {
  expect(routeNames.supplier).not.toHaveProperty("storePages");
  const offenders = [...sourceFiles(join(root, "apps")), ...sourceFiles(join(root, "packages"))]
    .filter((file) => /\.(ts|tsx)$/.test(file))
    .filter((file) => {
      const text = readFileSync(file, "utf8");
      return (
        text.includes("SupplierStorePagesView") ||
        text.includes("supplier.storePages")
      );
    })
    .map((file) => relative(root, file));
  expect(offenders).toEqual([]);
});

it("creates a package from the packages screen and lists it there at once", async () => {
  mount(Admin);
  click("Packages & offers");
  click("New package");
  // The existing product editor, in its new-record mode, with the pack fields already on.
  expect(
    (screen.getByRole("checkbox", { name: "Also sell in packs" }) as HTMLInputElement)
      .checked,
  ).toBe(true);
  fill("Product name", "Clinic pack");
  fill("Brand", "Demo");
  fill("Price (EGP)", "40");
  choose("Units per pack", "12");
  fill("Pack price (EGP)", "420");
  await uploadPhoto();
  click("Publish package");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const created = store
    .snapshot()
    .products.find((product) => product.name === "Clinic pack")!;
  expect(created).toMatchObject({ owner: "admin", status: "Published" });
  expect(created.pack).toEqual({ size: 12, price: 42000 });
  // Listed on the screen it was created from, with its own pack price.
  expect(screen.getByText("Clinic pack")).toBeTruthy();
  expect(screen.getByText("Pack of 12")).toBeTruthy();
});

it("sends a supplier's package to the review queue and stops the button while paused", async () => {
  mount(Supplier);
  click("Packages & offers");
  click("New package");
  fill("Product name", "Nile pack");
  fill("Brand", "Nile");
  fill("Price (EGP)", "30");
  choose("Units per pack", "6");
  fill("Pack price (EGP)", "170");
  await uploadPhoto();
  click("Submit for review");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const created = store
    .snapshot()
    .products.find((product) => product.name === "Nile pack")!;
  expect(created).toMatchObject({ owner: "supplier", status: "Pending" });
  expect(created.pack).toEqual({ size: 6, price: 17000 });
  expect(screen.getByText("Nile pack")).toBeTruthy();

  // The same queue products go through: the admin decides it.
  mount(Admin);
  click(/^Reviews/);
  expect(screen.getByText("Nile pack")).toBeTruthy();

  // A paused supplier keeps the screen and its warning, and the new button goes with it.
  store.send({ type: "setting", role: "admin", key: "submissions", value: false }, store.snapshot());
  mount(Supplier);
  click("Packages & offers");
  expect(button("New package").hasAttribute("disabled")).toBe(true);
  expect(
    screen.getAllByText("Supplier submissions are paused.").length,
  ).toBeGreaterThan(0);
});

it("keeps a bundle's own editor and its create action on the same screen", async () => {
  mount(Admin);
  click("Packages & offers");
  // Both create actions sit together, and the bundle keeps its empty-state call to action.
  expect(button("New package")).toBeTruthy();
  expect(button("New bundle")).toBeTruthy();
  click("New bundle");
  await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
  expect(screen.getByRole("dialog").textContent).toContain("New bundle");
});
