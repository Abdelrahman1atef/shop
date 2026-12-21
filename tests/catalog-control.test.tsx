import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  act,
  render,
  fireEvent,
  cleanup,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { photoData, uploadPhoto } from "./photo";
import { Admin } from "../apps/admin-web/src/App";
import { Supplier } from "../apps/supplier-web/src/App";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { signInFor } from "./session";
import { apply } from "@shop/shared/data/shop_commands";
import { shopSchema } from "@shop/shared/domain/shop";
import { seed } from "@shop/shared/data/seed";
import { supplierSession } from "@shop/shared/state/supplier_session";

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
afterEach(cleanup);
function mount(App: typeof Admin) {
  cleanup();
  signInFor(App);
  render(
      <App />
  );
}
async function click(name: string | RegExp) {
  fireEvent.click(await screen.findByRole("button", { name }));
}
async function fill(name: string, value: string) {
  fireEvent.change(await screen.findByRole("textbox", { name }), {
    target: { value },
  });
}
/**
 * Chooses a value from either kind of dropdown the apps have: a native select in
 * an editor, or the app's own combobox, which is opened and then pressed.
 */
async function choose(name: string, value: string) {
  const control = await screen.findByRole("combobox", { name });
  if (control.tagName === "SELECT") {
    fireEvent.change(control, { target: { value } });
    return;
  }
  fireEvent.click(control);
  const option = screen
    .getAllByRole("option")
    .find((node) => node.textContent?.trim() === value);
  if (!option) throw new Error(`No option ${value} in ${name}`);
  fireEvent.click(option);
}
async function review(name: string) {
  // The change queue is its own screen section: it arrives with the screen.
  const queue = await waitFor(() => {
    const node = document.querySelector(".change-queue");
    if (!node) throw new Error("the change queue is not on screen yet");
    return node as HTMLElement;
  });
  fireEvent.click(await within(queue).findByRole("button", { name }));
}
async function editCategory(name: string) {
  const card = (await screen.findByRole("heading", { name })).closest("article")!;
  fireEvent.click(await within(card).findByRole("button", { name: "Edit" }));
}

it("approves supplier categories before use in both editors, storefront search, details and direct navigation", async () => {
  mount(Supplier);
  await click("Categories");
  await click("Add category");
  await fill("English name", "Rotary care");
  await fill("Arabic name", "عناية دوّارة");
  await choose("Product option template", "Endodontics");
  await uploadPhoto();
  await click("Submit for review");
  await waitFor(async () => expect(store.snapshot().proposals).toHaveLength(1));
  expect(store.snapshot().categories).toHaveLength(8);
  expect(
    shopSchema.parse(JSON.parse(localStorage.getItem("dentora.demo.v1")!))
      .proposals,
  ).toHaveLength(1);
  mount(Storefront);
  expect(screen.queryByText("Rotary care")).toBeNull();
  mount(Admin);
  await click(/^Reviews/);
  await review("Approve");
  expect(store.snapshot().proposals).toHaveLength(0);
  const created = store.snapshot().categories.at(-1)!;
  expect(created).toMatchObject({
    name: "Rotary care",
    image: photoData,
    template: "Endodontics",
    version: 1,
  });
  for (const App of [Supplier, Admin]) {
    history.replaceState(null, "", "/");
    mount(App);
    await click("Add product");
    await choose("Category", created.id);
    expect(await screen.findByRole("button", { name: "File length" })).toBeTruthy();
  }
  await fill("Product name", "Special kit");
  await fill("Brand", "Example");
  await fill("Price (EGP)", "55");
  await uploadPhoto();
  await click("File length");
  await click("Publish product");
  await waitFor(async () => expect(screen.queryByRole("dialog")).toBeNull());
  mount(Storefront);
  await click("Rotary care");
  expect(location.hash).toBe("#/" + created.id);
  mount(Storefront);
  expect((await screen.findByRole("heading", { level: 1 })).textContent).toContain(
    "Rotary care",
  );
  fireEvent.click(await screen.findByRole("link", { name: "Example Special kit" }));
  expect(
    await screen.findByRole("radio", { name: "25 mm", checked: true }),
  ).toBeTruthy();
  await click("العربية");
  expect(await screen.findByRole("button", { name: "عناية دوّارة" })).toBeTruthy();
  await click("English");
  fireEvent.change(await screen.findByLabelText("Search products"), {
    target: { value: "عناية دوّارة" },
  });
  await click("Search");
  expect(await screen.findByText("Special kit")).toBeTruthy();
}, 45000);

it("renames, reorders and removes a category from navigation without unpublishing products", async () => {
  mount(Admin);
  await click("Categories");
  await click("Move earlier Instruments");
  await editCategory("Instruments");
  await fill("English name", "Manual tools");
  await click("Save category");
  await waitFor(async () =>
    expect(store.snapshot().categories[0].name).toBe("Manual tools"),
  );
  history.replaceState(null, "", "/");
  mount(Storefront);
  expect(document.querySelector(".categories button")?.textContent).toBe(
    "Manual tools",
  );
  await click("Manual tools");
  expect(location.hash).toBe("#/Instruments");
  expect(await screen.findByText("Mirror & Probe Set")).toBeTruthy();
  mount(Admin);
  await click("Categories");
  await editCategory("Manual tools");
  fireEvent.click(
    await screen.findByRole("checkbox", { name: "Show in category navigation" }),
  );
  await click("Save category");
  await waitFor(async () =>
    expect(store.snapshot().categories[0].listed).toBe(false),
  );
  history.replaceState(null, "", "/");
  mount(Storefront);
  expect(screen.queryByText("Manual tools")).toBeNull();
  await click("Shop all");
  expect(await screen.findByText("Mirror & Probe Set")).toBeTruthy();
});

it("keeps a supplier's banner edit private until approval and isolates the published language", async () => {
  // The supplier no longer has a store-pages screen, so its submission is the same action the
  // editor used to send: what is under test is that it stays a proposal until the admin decides.
  const hero = store.snapshot().pages.hero;
  store.send({
    type: "page",
    role: "supplier",
    supplier: supplierSession(),
    page: "hero",
    language: "en",
    previous: hero.en,
    copy: { ...hero.en, title: "Dental essentials" },
    requestId: crypto.randomUUID(),
  }, store.snapshot());
  expect(store.snapshot().proposals).toHaveLength(1);
  mount(Storefront);
  expect(await screen.findByText(/Dental supplies,/)).toBeTruthy();
  mount(Admin);
  await click(/^Reviews/);
  await review("Approve");
  history.replaceState(null, "", "/");
  mount(Storefront);
  expect(await screen.findByText(/Dental essentials/)).toBeTruthy();
  await click("العربية");
  expect(await screen.findByText(/مستلزمات الأسنان/)).toBeTruthy();
  await click("English");
});
it("returns feedback to the supplier on its reviews screen and leaves the existing policy unchanged", async () => {
  const privacy = store.snapshot().pages.privacy.en;
  store.send({
    type: "page",
    role: "supplier",
    supplier: supplierSession(),
    page: "privacy",
    language: "en",
    previous: privacy,
    copy: { ...privacy, title: "New policy" },
    requestId: crypto.randomUUID(),
  }, store.snapshot());
  expect(store.snapshot().proposals).toHaveLength(1);
  mount(Admin);
  await click(/^Reviews/);
  await review("Reject");
  await fill("Feedback for supplier", "Please revise");
  await review("Confirm rejection");
  expect(store.snapshot().pages.privacy.en.title).toBe("Privacy policy");
  // The feedback reaches the supplier where its submissions live now: its reviews screen.
  mount(Supplier);
  await click(/^Reviews/);
  expect(await screen.findByText("Please revise")).toBeTruthy();
  await click("Dismiss");
  expect(store.snapshot().proposals).toHaveLength(0);
});
it("honors pause, immediate publication, duplicates, stale proposals and repeated decisions", async () => {
  const current = seed();
  const item = { ...current.categories[1], name: "Tools" };
  const action = {
    type: "category",
    item,
    role: "supplier",
    requestId: crypto.randomUUID(),
  } as const;
  const page = {
    type: "page",
    role: "supplier",
    page: "about",
    language: "en",
    previous: current.pages.about.en,
    copy: { ...current.pages.about.en, title: "Team" },
    requestId: crypto.randomUUID(),
  } as const;
  const pause = apply(current, {
    type: "setting",
    role: "admin",
    key: "submissions",
    value: false,
  });
  expect(() => apply(pause, action)).toThrow(/paused/);
  expect(() => apply(pause, page)).toThrow(/paused/);
  const immediate = apply(current, {
    type: "setting",
    role: "admin",
    key: "review",
    value: false,
  });
  expect(apply(immediate, action).categories[1].name).toBe("Tools");
  expect(apply(immediate, page).pages.about.en.title).toBe("Team");
  const pending = apply(current, action);
  expect(() =>
    apply(pending, { ...action, requestId: crypto.randomUUID() }),
  ).toThrow(/waiting/);
  expect(() =>
    apply(current, { ...action, item: { ...item, name: "restorative" } }),
  ).toThrow(/exists/);
  const decide = {
    type: "decideChange",
    role: "admin",
    id: action.requestId,
  } as const;
  const approved = apply(pending, decide);
  expect(() => apply(approved, decide)).toThrow();
  const changed = apply(pending, {
    ...action,
    role: "admin",
    item: { ...item, name: "Hand tools" },
  });
  expect(() => apply(changed, decide)).toThrow();
  expect(changed.categories[1].name).toBe("Hand tools");
  const pendingCopy = apply(current, page);
  const edited = apply(pendingCopy, {
    ...page,
    role: "admin",
    copy: { ...page.copy, title: "Another edit" },
  });
  expect(() => apply(edited, { ...decide, id: page.requestId })).toThrow(
    /page changed/,
  );
});
it("migrates the previous demo with its edited pages, orders and saved products intact", async () => {
  const { categories, proposals, pages, ...base } = seed();
  const old = {
    ...base,
    saved: ["D101"],
    pages: { about: pages.about, privacy: pages.privacy },
  };
  old.pages.about.en.title = "Original changes";
  localStorage.setItem("dentora.demo.v1", JSON.stringify(old));
  window.dispatchEvent(new StorageEvent("storage", { key: "dentora.demo.v1" }));
  // Assert the fields this test is about, not a whole migrated snapshot: a migration that
  // dropped every order would still equal itself.
  const loaded = store.snapshot();
  expect(loaded.pages.about.en.title).toBe("Original changes");
  expect(loaded.saved).toEqual(["D101"]);
  expect(loaded.orders.map((order) => order.id)).toEqual(
    old.orders.map((order) => order.id),
  );
  expect(loaded.products.length).toBe(old.products.length);
});

it("keeps older submissions in review when automatic publication is enabled", async () => {
  const shop = store.snapshot();
  const item = { ...shop.categories[0], name: "Dental restoration" };
  const change = {
    type: "category",
    role: "supplier",
    item,
    requestId: crypto.randomUUID(),
  } as const;
  store.send(change, shop);
  store.send(
    { type: "setting", role: "admin", key: "review", value: false },
    store.snapshot(),
  );
  const current = store.snapshot();
  const product = current.products.find((p) => p.status === "Pending")!;
  expect(() =>
    apply(current, {
      type: "save",
      existing: product,
      role: "supplier",
      data: product,
    }),
  ).toThrow(/waiting/);
  expect(() => apply(current, { ...change, requestId: undefined })).toThrow(
    /waiting/,
  );
  mount(Supplier);
  await click("Products");
  const row = (await screen.findByText(product.id)).closest(".record") as HTMLElement;
  expect(within(row).queryByRole("button", { name: "Edit" })).toBeNull();
  expect(store.snapshot().proposals).toHaveLength(1);
});

it("recovers the storefront when an open custom category is removed by a reset", async () => {
  const current = store.snapshot();
  const item = {
    ...current.categories[0],
    id: `cat-${crypto.randomUUID()}` as const,
    version: 0,
    name: "Cosmetic",
    ar: "تجميل",
    image: photoData,
  };
  store.send({ type: "category", role: "admin", item }, current);
  mount(Storefront);
  await click("Cosmetic");
  expect(location.hash).toBe("#/" + item.id);
  act(() => store.send("reset", store.snapshot()));
  expect(location.hash).toBe("#/");
  expect(await screen.findByText("Shop by category")).toBeTruthy();
});
