import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { market } from "@shop/shared/features/market-preview/presentation/widgets/market";
import { Marketplace } from "@shop/shared/features/market-preview/presentation/views/MarketplaceView";
import { MarketStoreView } from "@shop/shared/features/market-preview/presentation/views/MarketStoreView";
import { MarketAdminView } from "@shop/shared/features/market-preview/presentation/views/MarketAdminView";
import { SupplierPortalView } from "@shop/shared/features/market-preview/presentation/views/SupplierPortalView";
import {
  catalog,
  defaultChoice,
  groupCart,
  keyOf,
  previewSchema,
  quote,
  samplePreview,
  subtotal,
} from "@shop/shared/features/market-preview/data/model/responses/market_preview";
import { store } from "@shop/shared/data/shop_storage";

const key = "kelancare.market.preview.1";
function mount(app: "store" | "supplier" | "admin", page = "") {
  cleanup();
  history.replaceState(null, "", "/" + market + page);
  render(
      <Marketplace
        app={app}
        preview={
          app === "store" ? (
            <MarketStoreView />
          ) : app === "admin" ? (
            <MarketAdminView />
          ) : (
            <SupplierPortalView />
          )
        }
      >
        Original store
      </Marketplace>
  );
}
function snapshot() {
  return previewSchema.parse(JSON.parse(localStorage.getItem(key)!));
}
const button = (name: string) => screen.getByRole("button", { name });
const click = (name: string) => fireEvent.click(button(name));
const fill = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
beforeEach(() => {
  window.scrollTo = vi.fn();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  localStorage.removeItem(key);
});
afterEach(cleanup);

it("quotes by supplier, shade, format and pack, collecting delivery only once per group", () => {
  const data = samplePreview();
  expect(previewSchema.safeParse(data).success).toBe(true);
  expect([0, 1, 2].map((i) => quote(data, defaultChoice(0, i)).total)).toEqual([
    91000, 89000, 89000,
  ]);
  data.cart.push({ choice: defaultChoice(4), quantity: 1, price: 15000 });
  const groups = groupCart(data);
  expect(groups.map((g) => subtotal(g.lines) + g.fee)).toEqual([71000, 89000]);
  expect(
    previewSchema.safeParse({
      ...data,
      cart: [{ ...data.cart[0], choice: { ...defaultChoice(), format: 99 } }],
    }).success,
  ).toBe(false);
});
it("renders one card per master product, three offers and a supplier storefront", () => {
  mount("store", "/shop");
  expect(screen.getAllByRole("heading", { name: "Filtek Z250" })).toHaveLength(
    1,
  );
  expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(
    catalog.length,
  );
  mount("store", "/item/0-1-1-0-0");
  expect(screen.getAllByRole("button", { name: "Add to cart" })).toHaveLength(
    3,
  );
  click("A3");
  click("Capsules");
  click("Pack of 4");
  fireEvent.click(screen.getAllByRole("button", { name: "Add to cart" })[2]);
  expect(keyOf(snapshot().cart.at(-1)!.choice)).toBe("0-2-2-1-1");
  mount("store", "/suppliers/2");
  expect(screen.getByRole("heading", { name: /Delta Dental/ })).toBeTruthy();
  click("Favorite supplier");
  expect(snapshot().favorites).toEqual([0, 2]);
});
it("reviews exact reorders, blocks unavailable lines, places one split sample and keeps original store unchanged", async () => {
  const original = store.snapshot();
  mount("store", "/again");
  expect(screen.getAllByText(/Price changed/).length).toBeGreaterThan(0);
  expect(screen.getByText(/Unavailable · Compare alternatives/)).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: "Add to cart" })[0]);
  expect(snapshot().cart.at(-1)).toMatchObject({
    choice: { product: 1, pack: true, value: 1 },
    price: 225000,
  });
  mount("store", "/cart");
  click("Review order");
  click("Confirm demo order");
  await screen.findByText("K-2049");
  expect(snapshot().orders[0].deliveries).toHaveLength(2);
  expect(snapshot().cart).toEqual([]);
  expect(store.snapshot()).toBe(original);
});
it("keeps supplier edits scoped and invalidates changed prices before checkout", async () => {
  mount("supplier", "/products");
  await screen.findByLabelText("Price (EGP)");
  fill("Price (EGP)", "920");
  click("Save offer");
  const data = snapshot();
  expect(quote(data, defaultChoice()).price).toBe(92000);
  expect(quote(data, defaultChoice(0, 1)).price).toBe(87000);
  fill("Supplier", "1");
  await screen.findByText(/Today at/);
  expect(screen.queryByText("Flex file 20")).toBeNull();
  expect(screen.getByText("Flex file 21")).toBeTruthy();
  mount("store", "/cart");
  click("Review order");
  data.offers["0-1-1-0-0"] = { ...data.offers["0-0-1-0-0"], price: 95000 };
  localStorage.setItem(key, JSON.stringify(data));
  fireEvent(window, new StorageEvent("storage", { key }));
  expect(button("Confirm demo order").hasAttribute("disabled")).toBe(true);
  click("Close");
  expect(button("Review order").hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /Accept new price/ }));
  expect(button("Review order").hasAttribute("disabled")).toBe(false);
});
it("takes a proposal through catalog review without publishing a new product", async () => {
  mount("supplier", "/products");
  fireEvent.click(await screen.findByText("Submit new product"));
  for (const field of [
    "Product name",
    "Brand",
    "Category",
    "Specifications",
    "Manufacturer reference",
    "Device document reference",
  ])
    fill(field, "Specimen");
  fill("GTIN", "01234567891234");
  click("Submit for review");
  expect(snapshot().submissions[0].status).toBe("Pending");
  mount("admin", "/catalog");
  fireEvent.click(await screen.findByRole("button", { name: "Specimen" }));
  expect(button("Reject").hasAttribute("disabled")).toBe(true);
  fill("Feedback for supplier", "Missing material");
  click("Reject");
  expect(snapshot().submissions[0]).toMatchObject({
    status: "Rejected",
    note: "Missing material",
  });
  expect(catalog.some((p) => p.name === "Specimen")).toBe(false);
});
it("supports Arabic, empty lists, invalid links and recovery from damaged sample data", async () => {
  localStorage.setItem(key, "broken");
  mount("store");
  expect(screen.getByRole("alert")).toBeTruthy();
  click("Reset preview");
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Reset preview",
    }),
  );
  click("العربية");
  await waitFor(() => expect(document.documentElement.dir).toBe("rtl"));
  expect(screen.getByText("قارن ٣ عروض")).toBeTruthy();
  click("English");
  mount("store", "/item/invalid");
  expect(screen.getByRole("alert").textContent).toBe("Product unavailable");
});
it("saves an unfinished draft for just one seller", async () => {
  mount("supplier", "/products");
  fireEvent.click(await screen.findByText("Submit new product"));
  fill("Product name", "Unfinished");
  click("Save draft");
  expect(snapshot().drafts[0].name).toBe("Unfinished");
  expect(snapshot().drafts[1]).toBeUndefined();
  expect(snapshot().submissions.some((s) => s.name === "Unfinished")).toBe(
    false,
  );
});
it("returns a catalog rejection note to the supplier that submitted it", async () => {
  mount("supplier", "/products");
  fireEvent.click(await screen.findByText("Submit new product"));
  for (const field of [
    "Product name",
    "Brand",
    "Category",
    "Specifications",
    "Manufacturer reference",
    "Device document reference",
  ])
    fill(field, "Second file");
  fill("GTIN", "01234567891299");
  click("Submit for review");
  mount("admin", "/catalog");
  fireEvent.click(await screen.findByRole("button", { name: "Second file" }));
  fill("Feedback for supplier", "Wrong taper");
  click("Reject");
  expect(snapshot().submissions[0]).toMatchObject({
    status: "Rejected",
    note: "Wrong taper",
  });
  mount("supplier", "/products");
  const history = await screen.findByRole("heading", {
    name: /Approval history/,
  });
  fireEvent.click(
    within(history.closest("section")!).getByRole("button", {
      name: "Second file",
    }),
  );
  expect(
    within(screen.getByRole("dialog")).getByText(/Wrong taper/),
  ).toBeTruthy();
});
it("searches records and reports an empty state", async () => {
  mount("admin", "/catalog");
  await screen.findByRole("heading", { name: /Catalog reviews/ });
  fill("Search Catalog reviews", "Flex file 21");
  expect(screen.queryByRole("button", { name: "Flex file 20" })).toBeNull();
  expect(screen.getByRole("button", { name: "Flex file 21" })).toBeTruthy();
  fill("Search Catalog reviews", "nothing here");
  expect(screen.getByText("No matching records.")).toBeTruthy();
});
it("lists the suppliers for oversight on the admin marketplace tab", async () => {
  mount("admin", "/applications");
  const heading = await screen.findByRole("heading", { name: /Suppliers/ });
  expect(
    screen.queryByRole("heading", { name: /Supplier applications/ }),
  ).toBeNull();
  const section = heading.closest("section")!;
  expect(within(section).getAllByRole("button")).toHaveLength(3);
  fireEvent.click(within(section).getByRole("button", { name: "Nile Supply" }));
  expect(
    within(screen.getByRole("dialog"))
      .getByRole("link", { name: "View store" })
      .getAttribute("href"),
  ).toBe("/#/market/suppliers/0");
});
it("tracks an exact offer, schedules reminders and previews clinic lists without placing orders", () => {
  mount("store", "/item/0-2-2-0-1");
  click("Track price");
  fill("Target price (EGP)", "2999.50");
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }),
  );
  click("Remind in 30 days");
  expect(snapshot().alerts["0-2-2-0-1"]).toBe(299950);
  mount("store", "/saved");
  fireEvent.click(screen.getAllByRole("button", { name: "Snooze" })[1]);
  expect(snapshot().reminders["0-2-2-0-1"]).toBe("later");
  mount("store", "/compare/0-2-2-0-1");
  fireEvent.click(screen.getByLabelText("Show differences"));
  mount("store", "/clinic");
  expect(screen.getByText("Monthly supplies")).toBeTruthy();
  expect(snapshot().orders).toHaveLength(4);
});
it("limits a return to one delivered item and shares the dispute state", async () => {
  mount("store", "/orders");
  fireEvent.click(screen.getAllByRole("button", { name: "Request return" })[0]);
  expect(Object.keys(snapshot().returns)).toHaveLength(1);
  mount("supplier", "/returns");
  fireEvent.click(await screen.findByText("K-2048-1"));
  click("Disputed");
  mount("store", "/orders");
  expect(screen.getByText("Disputed")).toBeTruthy();
  expect(
    screen.getAllByRole("button", { name: "Request return" }),
  ).toHaveLength(1);
});
it("renders the remaining preview routes with local sample data", async () => {
  for (const route of [
    "kits",
    "student",
    "learn",
    "account",
    "item/99-0-1-0-0",
  ]) {
    mount("store", "/" + route);
    expect(screen.getByRole("main").textContent).toBeTruthy();
  }
  for (const app of ["admin", "supplier"] as const) {
    mount(app);
    await screen.findByText("Needs attention");
    const routes = Array.from(
      screen.getByRole("navigation").querySelectorAll("a"),
    );
    for (const link of routes) {
      const target = link.getAttribute("href")!;
      history.replaceState(null, "", "/" + target);
      fireEvent(window, new HashChangeEvent("hashchange"));
      expect(screen.getByRole("main").textContent).toBeTruthy();
    }
  }
});
