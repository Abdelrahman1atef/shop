import { afterEach, beforeEach, it, expect, vi } from "vitest";
import {
  act,
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { Admin } from "../apps/admin-web/src/App";
import { Storefront } from "../apps/customer-web/src/App";
import { Supplier } from "../apps/supplier-web/src/App";
import { uploadPhoto } from "./photo";
import { store } from "@shop/shared/data/shop_storage";
import { templates } from "@shop/shared/domain/options";
import { apply } from "@shop/shared/data/shop_commands";
import { shopSchema } from "@shop/shared/domain/shop";
import { readFileSync } from "node:fs";
import { signInFor } from "./session";

function mount(App: typeof Admin) {
  cleanup();
  signInFor(App);
  render(
      <App />
  );
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const fill = (name: string, value: string) =>
  fireEvent.change(screen.getByRole("textbox", { name }), {
    target: { value },
  });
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

it("starts with store-owned products, scopes filters and shows new admin publications", async () => {
  mount(Admin);
  click("Products");
  expect(button(/^My products/).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("D101")).toBeTruthy();
  expect(screen.queryByText("D102")).toBeNull();
  click(/^Supplier products/);
  expect(screen.getByText("D102")).toBeTruthy();
  expect(screen.queryByText("D101")).toBeNull();
  fireEvent.click(screen.getByRole("combobox", { name: "Status" }));
  fireEvent.click(screen.getByRole("option", { name: "Pending" }));
  expect(screen.queryByText("D102")).toBeNull();
  expect(screen.getByText("D113")).toBeTruthy();
  click(/^All products/);
  expect(screen.getByText("D101")).toBeTruthy();
  expect(screen.getByText("D102")).toBeTruthy();
  click(/^Supplier products/);
  click("Add product");
  fill("Product name", "Clinic pack");
  fill("Brand", "Demo");
  fill("Price (EGP)", "21");
  await uploadPhoto();
  click("Publish product");
  expect(await screen.findByText("Clinic pack")).toBeTruthy();
  expect(button(/^My products/).getAttribute("aria-pressed")).toBe("true");
  mount(Supplier);
  click("Products");
  expect(screen.queryByText("Clinic pack")).toBeNull();
  // The supplier portal has neither a store-pages screen nor the admin's settings.
  expect(screen.queryByRole("button", { name: "Store pages" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();
});

it.each([Admin, Supplier])(
  "previews category values before naming a product and restores drafts in %s",
  (App) => {
    mount(App);
    click("Add product");
    const choose = (value: string) =>
      fireEvent.change(screen.getByLabelText("Category"), {
        target: { value },
      });
    for (const [category, groups] of Object.entries(templates)) {
      choose(category);
      for (const group of groups)
        expect(button(group.name).textContent).toContain(group.initial);
    }
    choose("Endodontics");
    click("File length");
    fill("Values", "20 mm, 25 mm");
    choose("Restorative");
    expect(screen.queryByLabelText("Values")).toBeNull();
    expect(screen.queryByRole("button", { name: "File length" })).toBeNull();
    choose("Endodontics");
    expect((screen.getByLabelText("Values") as HTMLInputElement).value).toBe(
      "20 mm, 25 mm",
    );
  },
);

it("publishes one translation at a time, keeps unsaved drafts separate and renders plain text", async () => {
  mount(Admin);
  click("Store pages");
  fill("Page title", "Our practice");
  click("Privacy policy");
  click("Arabic content");
  expect(
    screen.getByRole("link", { name: "View page" }).getAttribute("href"),
  ).toBe("/?lang=ar#/privacy");
  fill("Page title", "خصوصيّتك ١٢٣");
  fill("Page content", "  ");
  expect(button("Publish changes").hasAttribute("disabled")).toBe(true);
  fill("Page content", "<b>معلومات</b>");
  click("Preview");
  expect(screen.getByText("<b>معلومات</b>").tagName).toBe("P");
  click("Publish changes");
  await waitFor(() =>
    expect(store.snapshot().pages.privacy.ar.title).toBe("خصوصيّتك ١٢٣"),
  );
  expect(store.snapshot().pages.privacy.en.title).toBe("Privacy policy");
  click("About us");
  click("English content");
  expect(
    (screen.getByRole("textbox", { name: "Page title" }) as HTMLInputElement)
      .value,
  ).toBe("Our practice");
  click("Publish changes");
  await waitFor(() =>
    expect(store.snapshot().pages.about.en.title).toBe("Our practice"),
  );
  mount(Storefront);
  fireEvent.click(screen.getByRole("link", { name: "About us" }));
  expect(location.hash).toBe("#/about");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Our practice",
  );
  expect(screen.queryByText("Shop by category")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Privacy policy" }));
  expect(location.hash).toBe("#/privacy");
  mount(Storefront);
  expect(document.title).toBe("Privacy policy | Kelancare");
  click("العربية");
  expect(document.title).toBe("خصوصيّتك ١٢٣ | Kelancare");
  expect(screen.getByText("<b>معلومات</b>").closest("article")?.dir).toBe(
    "rtl",
  );
  click("English");
});

it("blocks conflicting edits, offers a reload and rejects blank content in the command", () => {
  mount(Admin);
  click("Store pages");
  fill("Page title", "My draft");
  const current = store.snapshot();
  const previous = current.pages.about.en;
  const action = {
    type: "page",
    role: "admin",
    page: "about",
    language: "en",
    previous,
    copy: { ...previous, title: "Another edit" },
  } as const;
  expect(() =>
    apply(current, { ...action, copy: { ...previous, body: " " } }),
  ).toThrow();
  act(() => store.send(action, current));
  expect(button("Publish changes").hasAttribute("disabled")).toBe(true);
  expect(() => apply(store.snapshot(), action)).toThrow(/page changed/);
  click("Reload saved text");
  expect(
    (screen.getByRole("textbox", { name: "Page title" }) as HTMLInputElement)
      .value,
  ).toBe("Another edit");
});

it("keeps old demo data when adding pages and the accent setting", () => {
  const { pages, accent, ...old } = store.snapshot();
  old.saved = ["D101"];
  localStorage.setItem("dentora.demo.v1", JSON.stringify(old));
  window.dispatchEvent(new StorageEvent("storage", { key: "dentora.demo.v1" }));
  expect(store.snapshot()).toEqual({ ...old, pages, accent });
});

it("shares the store accent and persists the viewer's mode across the three apps", () => {
  mount(Admin);
  click("Settings");
  click("Teal");
  click("Switch to dark mode");
  expect(localStorage.getItem("dentora.theme")).toBe("dark");
  expect(
    shopSchema.parse(JSON.parse(localStorage.getItem("dentora.demo.v1")!))
      .accent,
  ).toBe("Teal");
  for (const App of [Supplier, Storefront]) {
    mount(App);
    expect(document.documentElement.dataset).toMatchObject({
      theme: "dark",
      accent: "Teal",
    });
  }
  click("Switch to light mode");
  expect(document.documentElement.dataset.theme).toBe("light");
  localStorage.setItem("dentora.theme", "dark");
  act(() =>
    window.dispatchEvent(new StorageEvent("storage", { key: "dentora.theme" })),
  );
  expect(document.documentElement.dataset.theme).toBe("dark");
});

it("positions discounts using the page direction and isolates only the percentage", () => {
  mount(Storefront);
  function check(dir: string) {
    const badges = document.querySelectorAll(".sale");
    expect(badges.length).toBeGreaterThan(0);
    badges.forEach((badge) => {
      expect(badge.closest("[dir]")?.getAttribute("dir")).toBe(dir);
      // The percentage is the only thing in the badge; its digits follow the language, so
      // Arabic shows −١٧% and English −17%.
      expect(badge.querySelector('bdi[dir="ltr"]')?.textContent).toMatch(
        /^−[0-9\u0660-\u0669]+%$/,
      );
      expect(
        badge.parentElement
          ?.querySelector(".favorite")
          ?.closest("[dir]")
          ?.getAttribute("dir"),
      ).toBe(dir);
    });
  }
  check("ltr");
  click("العربية");
  check("rtl");
  fireEvent.click(document.querySelector('a[href="/#/product/D101"]')!);
  expect(document.querySelector(".gallery-stage .sale")).toBeTruthy();
  check("rtl");
  click("English");
  check("ltr");
  const css = readFileSync("apps/customer-web/src/styles/shop.css", "utf8");
  expect(css).toMatch(/\.sale\s*\{[^}]*inset-inline-start/);
  expect(css).toMatch(/\.favorite\s*\{[^}]*inset-inline-end/);
});
