import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { uploadPhoto } from "./photo";
import { signInFor } from "./session";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { Admin } from "../apps/admin-web/src/App";
import { Supplier } from "../apps/supplier-web/src/App";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { useShopStore } from "@shop/shared/state/shop_store";
import { shopSchema, optionGroupsSchema } from "@shop/shared/domain/shop";
import { salesReport } from "@shop/shared/domain/sales";
import { seed } from "@shop/shared/data/seed";
import { apply } from "@shop/shared/data/shop_commands";
import { defaults } from "@shop/shared/domain/options";
import { encodePhoto } from "@shop/shared/presentation/widgets/photo_encode";
import type { ReactNode } from "react";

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
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function mountAt(hash: string, app: ReactNode) {
  cleanup();
  signInFor(app);
  history.replaceState(null, "", hash);
  render(app);
}
function mount(app: ReactNode) {
  cleanup();
  signInFor(app);
  history.replaceState(null, "", "/");
  render(app);
}
const click = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("button", { name }));
const fill = async (name: string, value: string) =>
  fireEvent.change(await screen.findByLabelText(name), { target: { value } });
async function startProduct() {
  await click("Add product");
  await fill("Product name", "Custom dental kit");
  await fill("Brand", "Dentora");
  await fill("Price (EGP)", "115.55");
  await uploadPhoto();
}
it("configures a supplier option through review, storefront and checkout", async () => {
  mount(<Supplier />);
  await startProduct();
  await fill("Category", "Disposables");
  await click("Glove size");
  await fill("Values", "S, M, XL");
  await fill("Default selection", "XL");
  await click("Submit for review");
  await waitFor(async () => expect(screen.queryByRole("dialog")).toBeNull());
  const product = store.snapshot().products[0];
  expect(product.status).toBe("Pending");
  expect(defaults(product)).toEqual({ "Glove size": "XL" });
  mount(<Admin />);
  await click(/^Reviews/);
  const row = screen
    .getByText("Custom dental kit")
    .closest(".record") as HTMLElement;
  expect(row.textContent).toContain("S / M / XL");
  fireEvent.click(await within(row).findByText("Approve"));
  mountAt("/#/product/" + product.id, <Storefront />);
  expect(await screen.findByRole("radio", { name: "XL", checked: true })).toBeTruthy();
  expect(screen.queryByRole("radio", { name: "L" })).toBeNull();
  fireEvent.click(
    within(await screen.findByRole("region", { name: "Product details" })).getByText(
      "Add to cart",
    ),
  );
  await click("Checkout");
  await fill("Recipient name", "Test buyer");
  await fill("Phone number", "01000000000");
  await fill("Street, building and apartment", "25 Sample Street");
  await click("Place demo order");
  const entry = salesReport(store.snapshot(), "supplier").orders[0];
  expect(entry.items).toHaveLength(1);
  expect(entry.items[0]).toMatchObject({
    price: 11555,
    owner: "supplier",
    options: { "Glove size": "XL" },
  });
});
it("supports custom options, Arabic values and removes choices on edit", async () => {
  mount(<Admin />);
  await startProduct();
  await click("Custom option");
  await fill("Option name", "نوع العبوة");
  await fill("Values", "صغير، كبير");
  await fill("Default selection", "كبير");
  await click("Publish product");
  await waitFor(async () => expect(screen.queryByRole("dialog")).toBeNull());
  expect(defaults(store.snapshot().products[0])).toEqual({
    "نوع العبوة": "كبير",
  });
  fireEvent.click(
    within(
      (await screen.findByText("Custom dental kit")).closest(".record") as HTMLElement,
    ).getByText("Edit"),
  );
  await click("Remove نوع العبوة");
  await click("Save changes");
  await waitFor(async () => expect(screen.queryByRole("dialog")).toBeNull());
  expect(defaults(store.snapshot().products[0])).toEqual({});
});
it("prevents empty, repeated or invalid options", async () => {
  const group = { name: "Shade", values: ["A1", "A2"], initial: "A2" };
  for (const rows of [
    [group, group],
    [{ ...group, values: ["A2", "a2"] }],
    [{ ...group, name: "__proto__" }],
    [{ ...group, initial: "A3" }],
    [{ ...group, values: [] }],
  ]) {
    expect(optionGroupsSchema.safeParse(rows).success).toBe(false);
  }
});
it("freezes legacy cart options before switching the default", async () => {
  const shop = seed();
  const product = shop.products.find((p) => p.id === "D103")!;
  const changed = apply(shop, {
    type: "save",
    role: "admin",
    existing: product,
    data: {
      ...product,
      optionGroups: [{ name: "Glove size", values: ["S", "L"], initial: "S" }],
    },
  });
  expect(changed.cart[1].options).toEqual({ "Glove size": "M" });
  expect(() =>
    apply(changed, {
      type: "checkout",
      date: "2026-12-19",
      remember: false,
      delivery: {
        recipient: "Sara",
        phone: "01000000000",
        city: "Cairo",
        district: "Maadi",
        address: "12 Nile Street",
        notes: "",
      },
    }),
  ).toThrow();
});
it("accepts a dropped image, saves its preview and uses it on the product page", async () => {
  const close = vi.fn();
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn().mockResolvedValue({ width: 2000, height: 1600, close }),
  );
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage,
  } as unknown as CanvasRenderingContext2D);
  const data = "data:image/webp;base64,ZmFrZQ==";
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(data);
  mount(<Admin />);
  await click("Add product");
  await fill("Product name", "Custom dental kit");
  await fill("Brand", "Dentora");
  await fill("Price (EGP)", "115.55");
  const file = new File(["test"], "item.png", { type: "image/png" });
  const zone = await screen.findByRole("button", { name: /Upload a photo/ });
  fireEvent.dragOver(zone);
  expect(zone.classList.contains("dragging")).toBe(true);
  fireEvent.drop(zone, { dataTransfer: { files: [file] } });
  await screen.findByText("Replace photo");
  // The full size is capped at 1200px on its long edge, so a 2000x1600 upload is drawn 1200x960.
  expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 1200, 960);
  expect(close).toHaveBeenCalled();
  await click("Publish product");
  await waitFor(async () => expect(screen.queryByRole("dialog")).toBeNull());
  const product = shopSchema.parse(
    JSON.parse(localStorage.getItem("dentora.demo.v1")!),
  ).products[0];
  expect(product.image).toBe(data);
  mountAt("/#/product/" + product.id, <Storefront />);
  expect(document.querySelector(".gallery img")?.getAttribute("src")).toBe(
    data,
  );
  expect(screen.queryByLabelText("Next photo")).toBeNull();
});
it("rejects invalid, corrupt and oversized uploads without losing the current photo", async () => {
  mount(<Admin />);
  await click("Add product");
  fireEvent.change(await screen.findByLabelText("Upload image"), {
    target: {
      files: [new File(["<svg/>"], "x.svg", { type: "image/svg+xml" })],
    },
  });
  expect(await screen.findByRole("alert")).toBeTruthy();
  // The sample grid is gone: a rejected upload leaves the field empty rather than falling back.
  expect(await screen.findByText("Upload a photo")).toBeTruthy();
  const decode = vi.fn().mockRejectedValue(new Error("Bad data"));
  vi.stubGlobal("createImageBitmap", decode);
  await expect(
    encodePhoto(
      new File([new Uint8Array(5242881)], "big.png", { type: "image/png" }),
    ),
  ).rejects.toThrow();
  expect(decode).not.toHaveBeenCalled();
  await expect(
    encodePhoto(new File(["bad"], "bad.png", { type: "image/png" })),
  ).rejects.toThrow();
});
it("reports only the supplier share of mixed orders and uses snapshot prices and ownership", async () => {
  const shop = seed();
  const date = { start: "2026-12-18", end: "2026-12-18" };
  const product = shop.products.find((p) => p.id === "D102")!;
  product.price = 100;
  product.owner = "admin";
  expect(salesReport(shop, "admin", date).gross).toBe(320000);
  const report = salesReport(shop, "supplier", date);
  expect(report.gross).toBe(245000);
  expect(report.orders[0].items.map((i) => i.id)).toEqual(["D102"]);
  expect(report.amounts.Delivered).toBe(0);
  expect(report.units).toBe(1);
  expect(
    salesReport(shop, "supplier", { ...date, stage: "Delivered" }).orders,
  ).toHaveLength(0);
  delete shop.orders[0].items[0].owner;
  product.owner = "supplier";
  expect(salesReport(shop, "supplier", date).gross).toBe(245000);
});
it("shows a filterable grid and updates delivered totals from the order action", async () => {
  mount(<Admin />);
  await click("Orders");
  // The board is its own screen, so the grid arrives with it.
  const grid = await waitFor(() => {
    const node = document.querySelector(".order-grid");
    if (!node) throw new Error("the order board is not on screen yet");
    return node as HTMLElement;
  });
  expect(grid.querySelectorAll(".order")).toHaveLength(6);
  await click(/^Shipped/);
  await waitFor(() => expect(grid.querySelectorAll(".order")).toHaveLength(2));
  const before = salesReport(store.snapshot(), "admin");
  fireEvent.click(screen.getAllByText("Mark as delivered")[0]);
  await waitFor(() => expect(grid.querySelectorAll(".order")).toHaveLength(1));
  const after = salesReport(store.snapshot(), "admin");
  expect(after.gross).toBe(before.gross);
  expect(after.amounts.Delivered - before.amounts.Delivered).toBe(156000);
});
it("filters sales and preserves the selected view in Arabic and English", async () => {
  mount(<Supplier />);
  await click("Accounting");
  await fill("From", "2026-12-18");
  expect(screen.queryByText(/Nitrile Examination Gloves/)).toBeNull();
  await click("By order");
  expect(await screen.findByText("Order #1048")).toBeTruthy();
  await click("العربية");
  expect(document.documentElement.dir).toBe("rtl");
  expect(await screen.findByText("طلب #1048")).toBeTruthy();
  await fill("الحالة", "Delivered");
  // The empty report is the shared empty panel now, with the clear action beside the copy.
  expect(
    await screen.findByText("لا توجد مبيعات تطابق عوامل التصفية."),
  ).toBeTruthy();
  // Both the filter row and the empty panel offer the clear action; either one resets the range.
  fireEvent.click(
    screen.getAllByRole("button", { name: "مسح عوامل التصفية" })[0],
  );
  mount(<Admin />);
  await click("الطلبات");
  expect(document.querySelector(".order-grid")?.textContent).toContain(
    "قيد التجهيز",
  );
  await click("المنتجات");
  await click("إضافة منتج");
  expect(await screen.findByLabelText("رفع صورة")).toBeTruthy();
  await click("إغلاق");
  await click("English");
  expect(document.documentElement.dir).toBe("ltr");
});

it("opens stale options for review instead of carrying their quantity into quick add", async () => {
  const product = store.snapshot().products.find((p) => p.id === "D103")!;
  store.send(
    {
      type: "save",
      role: "admin",
      existing: product,
      data: { ...product, pack: undefined, optionGroups: [] },
    },
    store.snapshot(),
  );
  mount(<Storefront />);
  // The same product can appear in the buy-again row and in best sellers; this test means the
  // product card, which is the one with the quick add button.
  const card = screen
    .getAllByText("Nitrile Examination Gloves • 100")
    .map((element) => element.closest("article")!)
    .find((article) => within(article).queryByText("View cart"))!;
  fireEvent.click(await within(card).findByText("View cart"));
  expect(
    within(await screen.findByRole("dialog")).getByText("Product unavailable"),
  ).toBeTruthy();
  expect(
    store.snapshot().cart.filter((line) => line.id === "D103"),
  ).toHaveLength(1);
  // Removing a cart line asks first, in the row: the press that removes is the confirm's.
  await click("Remove");
  await click("Remove");
  await click("Close");
  fireEvent.click(await within(card).findByText("Add to cart"));
  // A cart line is keyed by the offer the customer picked, so it carries that offer's id.
  expect(store.snapshot().cart.filter((line) => line.id === "D103")).toEqual([
    { id: "D103", quantity: 1, options: {}, offerId: "D103@kelancare-supply", packSize: undefined },
  ]);
});
it("prefers the selected color to a sample product specification", async () => {
  const p = store.snapshot().products.find((p) => p.id === "D103")!;
  store.send(
    {
      type: "save",
      role: "admin",
      existing: p,
      data: {
        ...p,
        optionGroups: [
          { name: "Glove size", values: ["L", "XL"], initial: "L" },
          { name: "Color", values: ["Pink", "White"], initial: "White" },
        ],
      },
    },
    store.snapshot(),
  );
  mountAt("/#/product/D103", <Storefront />);
  fireEvent.click(await screen.findByRole("radio", { name: "Pink" }));
  const specs = (await screen.findByText("Specifications")).closest("section")!;
  expect(await within(specs).findByText("Pink")).toBeTruthy();
  expect(within(specs).queryByText("Blue")).toBeNull();
});
it("keeps the last saved catalog when photo storage is full", async () => {
  const shop = store.snapshot();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Full", "QuotaExceededError");
  });
  expect(() =>
    store.send(
      {
        type: "save",
        role: "admin",
        data: { ...shop.products[0], image: "data:image/webp;base64,QQ==" },
      },
      shop,
    ),
  ).toThrow("Storage is full");
  expect(store.snapshot()).toBe(shop);
});

it("filters the product list from an overview metric card, across owners", async () => {
  mount(<Admin />);
  const published = store
    .snapshot()
    .products.filter((product) => product.status === "Published").length;
  const all = store.snapshot().products.length;
  expect(published).toBeLessThan(all);
  await waitFor(async () =>
    expect(await screen.findByRole("button", { name: /^Published/ })).toBeTruthy(),
  );
  fireEvent.click(await screen.findByRole("button", { name: /^Published/ }));
  // The status filter is the app's own dropdown: it shows the value it holds.
  await waitFor(async () =>
    expect((await screen.findByRole("combobox", { name: "Status" })).textContent).toContain(
      "Published",
    ),
  );
  const rows = [...document.querySelectorAll(".record")].filter((row) =>
    row.querySelector(".pill"),
  );
  expect(rows.length).toBe(published);
  expect(
    rows.every((row) => row.querySelector(".pill")?.textContent === "Published"),
  ).toBe(true);
});

it("keeps a paused supplier's pending product read-only on the reviews screen", async () => {
  mount(<Admin />);
  await click("Settings");
  fireEvent.click(
    await screen.findByRole("switch", { name: "Allow supplier submissions" }),
  );
  const pending = store
    .snapshot()
    .products.find(
      (product) => product.owner === "supplier" && product.status === "Pending",
    );
  expect(pending).toBeTruthy();
  mount(<Supplier />);
  await click(/^Reviews/);
  const row = await waitFor(async () => {
    const cell = await screen.findByText(pending!.id);
    return cell.closest(".record") as HTMLElement;
  });
  expect(within(row).queryByRole("button", { name: "Edit" })).toBeNull();
  expect(row.textContent).toContain("—");
});

it("keeps the admin overview on all owners and opens all products from View all", async () => {
  const all = store.snapshot().products.length;
  mount(<Admin />);
  const supplierOwned = store
    .snapshot()
    .products.filter((product) => product.owner === "supplier").length;
  expect(supplierOwned).toBeGreaterThan(0);
  // Recent products on the overview shows every owner, not just the admin's own.
  await waitFor(async () =>
    expect(document.querySelectorAll(".record").length).toBeGreaterThan(0),
  );
  // Each row names its own supplier, not one fixed seller.
  const supplierName = (id: string) =>
    store.snapshot().suppliers?.find((entry) => entry.id === id)?.name ?? id;
  const firstSupplierProduct = store
    .snapshot()
    .products.find((product) => product.owner === "supplier");
  const overviewRows = [...document.querySelectorAll(".record")];
  expect(
    overviewRows.some((row) =>
      row.textContent?.includes(
        supplierName(firstSupplierProduct!.offers![0].supplier),
      ),
    ),
  ).toBe(true);
  // Visiting the products screen leaves its owner filter behind; the overview ignores it.
  await click("Products");
  await waitFor(async () =>
    expect(document.querySelectorAll(".record").length).toBeGreaterThan(0),
  );
  await click("Overview");
  await waitFor(async () =>
    expect(
      [...document.querySelectorAll(".record")].some((row) =>
        row.textContent?.includes(
          supplierName(firstSupplierProduct!.offers![0].supplier),
        ),
      ),
    ).toBe(true),
  );
  // View all opens the products screen with every owner selected.
  await click("View all");
  await waitFor(async () =>
    expect(await screen.findByRole("button", { name: /All products/ })).toBeTruthy(),
  );
  expect(
    screen
      .getByRole("button", { name: /All products/ })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  await waitFor(async () =>
    expect(
      [...document.querySelectorAll(".record")].filter((row) =>
        row.querySelector(".pill"),
      ).length,
    ).toBe(all),
  );
});

it("shows a damaged saved snapshot next to the migration queue in admin settings", async () => {
  mount(<Admin />);
  await click("Settings");
  expect(screen.queryByText("Damaged saved data")).toBeNull();
  // What the session reports after the store kept an unreadable payload under shop.broken.
  useShopStore.setState({ damaged: "kept" });
  mount(<Admin />);
  await click("Settings");
  expect(await screen.findByText("Damaged saved data")).toBeTruthy();
  expect(
    await screen.findByText(/kept under the shop\.broken key/),
  ).toBeTruthy();
  useShopStore.setState({ damaged: null });
});
