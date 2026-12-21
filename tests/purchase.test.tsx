import { beforeEach, afterEach, it, vi, expect } from "vitest";
import {
  render,
  cleanup,
  fireEvent,
  screen,
  within,
  waitFor,
  act,
} from "@testing-library/react";
import { uploadPhoto } from "./photo";
import { Storefront } from "../apps/customer-web/src/App";
import { Admin } from "../apps/admin-web/src/App";
import { Supplier } from "../apps/supplier-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { migrate } from "@shop/shared/data/migration/migrate";
import { useCheckoutStore } from "../apps/customer-web/src/features/checkout/state/checkout_store";
import { seed } from "@shop/shared/data/seed";
import { apply, ShopError } from "@shop/shared/data/shop_commands";
import { shopSchema, total } from "@shop/shared/domain/shop";
import { salesReport } from "@shop/shared/domain/sales";
import { cartCount } from "@shop/shared/domain/options";
import { signInFor } from "./session";

const delivery = {
  recipient: "Test",
  city: "Giza",
  district: "Dokki",
  address: "25 Sample Street",
  phone: "01000000000",
  notes: "Reception",
};
const checkout = {
  type: "checkout",
  date: "2026-12-19T01:00:00.000Z",
  remember: true,
  delivery,
} as const;
const packs = { type: "quantity", id: "D103", packSize: 10, value: 2 } as const;
const click = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("button", { name }));
const fill = async (name: string, value: string) =>
  fireEvent.change(await screen.findByLabelText(name), { target: { value } });
function mount(App = Storefront, hash = "") {
  cleanup();
  signInFor(App);
  history.replaceState(null, "", "/" + hash);
  render(
      <App />
  );
}
function stored() {
  return shopSchema.parse(JSON.parse(localStorage.getItem("dentora.demo.v1")!));
}
beforeEach(() => {
  store.send("reset", store.snapshot());
  window.scrollTo = vi.fn();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "geolocation");
});

it("shares stock across packs, singles and sizes, snapshots prices and counts sales units", async () => {
  const current = seed();
  const next = apply(current, packs);
  expect(cartCount(next.cart, "D103")).toBe(21);
  expect(() =>
    apply(next, { ...packs, value: 7, options: { "Glove size": "S" } }),
  ).toThrow(ShopError);
  expect(() => apply(next, { ...packs, packSize: 2 })).toThrow(ShopError);
  const done = apply(next, checkout);
  expect(done.products.find((p) => p.id === "D103")?.stock).toBe(65);
  expect(total(done.orders[0].items)).toBe(600000);
  expect(salesReport(done, "admin", { start: "2026-12-19" }).units).toBe(22);
  const gloves = done.products.find((p) => p.id === "D103")!;
  const edited = apply(done, {
    type: "save",
    role: "admin",
    existing: gloves,
    data: { ...gloves, pack: undefined },
  });
  expect(edited.orders[0].items.at(-1)).toMatchObject({
    packSize: 10,
    price: 225000,
    quantity: 2,
  });
  expect(edited.products.find((p) => p.id === gloves.id)?.pack).toBeUndefined();
  const old = next.products.find((p) => p.id === "D103")!;
  const stale = apply(next, {
    type: "save",
    role: "admin",
    existing: old,
    data: { ...old, pack: { size: 5, price: 1000 } },
  });
  expect(() => apply(stale, checkout)).toThrow(ShopError);
  expect(apply(stale, { ...packs, value: 0 }).cart).toEqual([
    current.cart[0],
    { ...current.cart[1], options: { "Glove size": "M" } },
  ]);
});
it("keeps address snapshots out of supplier reporting and accepts receipt once after delivery", async () => {
  const shop = apply(seed(), { type: "quantity", id: "D102", value: 1 });
  expect(() =>
    apply(shop, { ...checkout, delivery: { ...delivery, phone: "no" } }),
  ).toThrow(ShopError);
  const ordered = apply(shop, checkout);
  expect(salesReport(ordered, "supplier").orders[0]).not.toHaveProperty(
    "delivery",
  );
  const receive = {
    type: "receive",
    id: "1049",
    date: "2026-12-19T03:00:00.000Z",
  } as const;
  expect(() => apply(ordered, receive)).toThrow(ShopError);
  const ship = {
    type: "advance",
    role: "admin",
    stage: "Processing",
    id: "1049",
    date: "2026-12-19T02:00:00.000Z",
  } as const;
  const shipped = apply(ordered, ship);
  expect(() =>
    apply(shipped, { ...ship, stage: "Shipped", date: checkout.date }),
  ).toThrow();
  const arrived = apply(shipped, { ...ship, stage: "Shipped" });
  const received = apply(arrived, receive);
  expect(() => apply(received, receive)).toThrow();
  const cleared = apply(received, { type: "delivery" });
  expect(cleared.delivery).toBeUndefined();
  expect(cleared.orders[0]).toMatchObject({
    delivery,
    receivedAt: receive.date,
  });
});
// This one walks the storefront, the admin and the storefront again in a single
// test: three app mounts, a checkout, a shipment and a receipt. The work is real,
// not a poll, so it gets its own ceiling instead of a default a loaded machine can
// trip. The suite's worker count stays as it is.
it("checks out a pack through full pages and follows the same order through admin shipment and receipt", async () => {
  mount(Storefront, "#/product/D103");
  fireEvent.click(await screen.findByRole("radio", { name: /Pack of 10/ }));
  expect(document.querySelector(".gallery .sale")).toBeNull();
  await click("Add to cart");
  await click("View cart");
  expect(location.hash).toBe("#/cart");
  expect(await screen.findByText(/Pack of 10/)).toBeTruthy();
  await click("Checkout");
  expect(location.hash).toBe("#/checkout");
  await fill("Recipient name", "Demo buyer");
  await fill("City", "Giza");
  await fill("District", "Dokki");
  await fill("Phone number", "12");
  await fill("Street, building and apartment", "25 Sample Street");
  await click("Place demo order");
  expect(await screen.findByText("Check your delivery details.")).toBeTruthy();
  expect(store.snapshot().orders.length).toBe(6);
  fireEvent.change(await screen.findByRole("textbox", { name: /Phone number/ }), {
    target: { value: "01234567890" },
  });
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      getCurrentPosition: (ok: PositionCallback) =>
        ok({
          coords: { latitude: 30.012345, longitude: 31.123456 },
        } as GeolocationPosition),
    },
  });
  await click("Use my current location");
  await click("Save address");
  expect(stored().delivery?.pin?.longitude).toBe(31.12346);
  mount(Storefront, "#/checkout");
  expect((await screen.findByLabelText("District") as HTMLInputElement).value).toBe(
    "Dokki",
  );
  await click("Place demo order");
  expect(location.hash).toBe("#/orders/1049");
  expect(stored().orders[0].delivery?.pin).toBeTruthy();
  expect(stored().orders[0].items.at(-1)?.packSize).toBe(10);
  mount(Admin);
  await click("Orders");
  await fill("Search orders", "Demo buyer");
  await click("View details");
  const details = within(await screen.findByRole("dialog"));
  expect(details.getByText("Demo buyer")).toBeTruthy();
  fireEvent.click(details.getByText("Mark as shipped"));
  fireEvent.click(details.getByText("Mark as delivered"));
  mount(Storefront, "#/orders");
  await fill("Search orders", "#1049");
  await click("Delivered");
  await click("View details");
  await click("Confirm receipt");
  expect(stored().orders[0].receivedAt).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Confirm receipt" })).toBeNull();
  await click("العربية");
  expect(await screen.findByText("عنوان التوصيل")).toBeTruthy();
  await click("English");
}, 45000);
it("supports denied or superseded GPS requests without overwriting manual location", async () => {
  let done: PositionCallback = () => {};
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      getCurrentPosition: vi
        .fn()
        .mockImplementationOnce((_: unknown, fail: () => void) => fail())
        .mockImplementationOnce((ok: PositionCallback) => {
          done = ok;
        }),
    },
  });
  mount(Storefront, "#/checkout");
  await click("Use my current location");
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Location unavailable",
  );
  await click("Use my current location");
  expect(
    screen
      .getByRole("button", { name: "Place demo order" })
      .hasAttribute("disabled"),
  ).toBe(true);
  await fill("District", "Nasr City");
  act(() =>
    done({ coords: { latitude: 30, longitude: 31 } } as GeolocationPosition),
  );
  fireEvent.click(
    await screen.findByRole("checkbox", { name: "Remember for next time" }),
  );
  await fill("Recipient name", "Test buyer");
  await fill("Phone number", "01000000000");
  await fill("Street, building and apartment", "25 Sample Street");
  await click("Place demo order");
  expect(stored().delivery).toBeUndefined();
  expect(stored().orders[0].delivery?.district).toBe("Nasr City");
  expect(stored().orders[0].delivery?.pin).toBeUndefined();
});
it.each([
  ["admin", Admin],
  ["supplier", Supplier],
] as const)("edits optional pack terms in the %s editor", async (role, App) => {
  mount(App);
  await click("Add product");
  await fill("Product name", "Mixing tips");
  await fill("Brand", "Sample");
  await fill("Price (EGP)", "35.75");
  await fill("Stock", "55");
  await uploadPhoto();
  fireEvent.click(await screen.findByRole("checkbox", { name: "Also sell in packs" }));
  await fill("Units per pack", "1");
  await fill("Pack price (EGP)", "125.55");
  const submit = role === "admin" ? "Publish product" : "Submit for review";
  expect(
    (await screen.findByRole("button", { name: submit })).hasAttribute("disabled"),
  ).toBe(true);
  await fill("Units per pack", "4");
  await click(submit);
  await waitFor(async () =>
    expect(stored().products[0].pack).toEqual({ size: 4, price: 12555 }),
  );
  expect(stored().products[0].status).toBe(
    role === "admin" ? "Published" : "Pending",
  );
});

async function mockPhoto() {
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn().mockResolvedValue({ width: 1024, height: 600, close: vi.fn() }),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  const data = "data:image/webp;base64,QUJD";
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(data);
  const file = new File(["demo"], "sample.png", { type: "image/png" });
  fireEvent.drop(await screen.findByRole("button", { name: /Upload a photo/ }), {
    dataTransfer: { files: [file] },
  });
  return data;
}
it("publishes an uploaded category photo and uses brand marks as the loading and error fallback", async () => {
  mount(Admin);
  expect(document.querySelector(".logo img")?.getAttribute("src")).toBe(
    "/brand/kelancare-lockup.svg",
  );
  await click("Categories");
  await click("Add category");
  await fill("English name", "Sterilization");
  await fill("Arabic name", "التعقيم");
  const data = await mockPhoto();
  await screen.findByText("Replace photo");
  await click("Save category");
  await waitFor(async () => expect(stored().categories.at(-1)?.image).toBe(data));
  mount();
  const img = screen
    .getByRole("button", { name: "Sterilization" })
    .querySelector("img")!;
  expect(img.getAttribute("src")).toBe(data);
  expect(img.parentElement?.classList.contains("photo-loading")).toBe(true);
  fireEvent.load(img);
  expect(img.parentElement?.classList.contains("photo-loading")).toBe(false);
  fireEvent.error(img);
  expect(img.parentElement?.classList.contains("photo-loading")).toBe(true);
});
it("lets the admin publish, reorder, hide and restore homepage banners with their own images and destinations", async () => {
  mount(Admin);
  await click("Home banners");
  const data = await mockPhoto();
  await screen.findByText("Replace photo");
  fireEvent.change(
    await screen.findByRole("combobox", { name: "Shop now destination" }),
    { target: { value: "Offers" } },
  );
  await click("Save banner");
  await waitFor(async () =>
    expect(stored().banners[0]).toMatchObject({
      target: "Offers",
      image: data,
    }),
  );
  await click("Move later");
  expect(stored().banners[1].id).toBe("hero");
  mount();
  expect(document.querySelector(".hero img")?.getAttribute("src")).toBe(
    "/endo.webp",
  );
  await click("Next slide");
  expect(document.querySelector(".hero img")?.getAttribute("src")).toBe(data);
  await click("Shop now");
  expect(location.hash).toBe("#/Offers");
  mount(Admin);
  await click("Home banners");
  await click("Main banner");
  fireEvent.click(await screen.findByRole("checkbox", { name: "Show on homepage" }));
  await click("Remove photo");
  await click("Save banner");
  await waitFor(async () => expect(stored().banners[1].visible).toBe(false));
  expect(stored().banners[1].image).toBeUndefined();
  expect(screen.queryByRole("link", { name: "View page" })).toBeNull();
  mount();
  expect(document.querySelectorAll(".hero .dots button")).toHaveLength(2);
  mount(Supplier);
  expect(screen.queryByRole("button", { name: "Home banners" })).toBeNull();
}, 15000);
it("keeps custom copy in a legacy store and only updates previously untouched samples", async () => {
  const { banners, ...old } = seed();
  expect(banners.length).toBe(3);
  old.pages.about.en.intro = "Custom intro";
  old.pages.privacy.en.body = old.pages.privacy.en.body.replace(
    "delivery details, saved locations, listings, uploaded images",
    "listings, uploaded product images",
  );
  old.products.forEach((p) => delete p.pack);
  localStorage.setItem("dentora.demo.v1", JSON.stringify(old));
  window.dispatchEvent(new StorageEvent("storage", { key: "dentora.demo.v1" }));
  const updated = store.snapshot();
  expect(updated.banners).toEqual(banners);
  expect(updated.pages.privacy.en.body).toContain("saved locations");
  expect(updated.pages.about.en.intro).toBe("Custom intro");
  expect(updated.products.find((p) => p.id === "D103")?.pack?.size).toBe(10);
});
it("does not reopen a stale admin modal after moving an order out of the current filter", async () => {
  mount(Admin);
  await click("Orders");
  await click(/^Shipped/);
  fireEvent.click(screen.getAllByText("View details")[0]);
  fireEvent.click(
    within(await screen.findByRole("dialog")).getByText("Mark as delivered"),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  await click(/^All /);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("picks a delivery area in Arabic and requires review after a cart price change", async () => {
  mount(Storefront, "#/checkout");
  await click("العربية");
  await click("اختيار منطقة التوصيل");
  await click("سموحة");
  expect((await screen.findByLabelText("المدينة") as HTMLInputElement).value).toBe(
    "الإسكندرية",
  );
  expect((await screen.findByLabelText("المنطقة") as HTMLInputElement).value).toBe(
    "سموحة",
  );
  await click("English");
  // The screen takes the cart it arrived with as already accepted, once it has settled.
  await waitFor(() =>
    expect(
      document.querySelector('[data-cart-review="true"]'),
    ).toBeTruthy(),
  );
  const product = store.snapshot().products.find((p) => p.id === "D103")!;
  act(() =>
    store.send(
      {
        type: "save",
        role: "admin",
        existing: product,
        data: { ...product, price: 26000 },
      },
      store.snapshot(),
    ),
  );
  expect(
    screen
      .getByRole("button", { name: "Place demo order" })
      .hasAttribute("disabled"),
  ).toBe(true);
  await click("Accept updated cart");
  await fill("Recipient name", "Test buyer");
  await fill("Phone number", "01000000000");
  await fill("Street, building and apartment", "25 Sample Street");
  await click("Place demo order");
  expect(stored().orders[0].items[1].price).toBe(26000);
  expect(stored().orders[0].delivery?.district).toBe("سموحة");
});
it("denies supplier layout changes, stale banner saves and invalid pack terms", async () => {
  const state = seed();
  const banner = state.banners[0];
  const publish = { type: "banner", role: "admin", banner } as const;
  expect(() =>
    apply(state, { ...publish, role: "supplier" as "admin" }),
  ).toThrow(ShopError);
  expect(() => apply(apply(state, publish), publish)).toThrow(ShopError);
  const product = state.products.find((p) => p.id === "D103")!;
  for (const pack of [
    { size: 1, price: 250 },
    { size: 1.5, price: 25 },
    { size: 10, price: 0 },
  ]) {
    expect(() =>
      apply(state, {
        type: "save",
        role: "admin",
        existing: product,
        data: { ...product, pack },
      }),
    ).toThrow(ShopError);
  }
});

it("sends an out-of-stock pack card and its button to the same page", async () => {
  const product = store.snapshot().products.find((p) => p.id === "D103")!;
  store.send(
    { type: "save", role: "admin", existing: product, data: { ...product, stock: 1 } },
    store.snapshot(),
  );
  mount(Storefront, "#/Packages");
  const button = await screen.findByRole("button", { name: "View single unit" });
  const card = button.closest(".product") as HTMLElement;
  expect(card).toBeTruthy();
  const link = card.querySelector("a.product-main") as HTMLAnchorElement;
  expect(link.getAttribute("href")).toMatch(/#\/product\/D103$/);
  /* The picture and the name are the link; it must go where the button goes. */
  fireEvent.click(link);
  expect(location.hash).toBe("#/product/D103");

  mount(Storefront, "#/Packages");
  fireEvent.click(await screen.findByRole("button", { name: "View single unit" }));
  expect(location.hash).toBe("#/product/D103");
});

it("charges a bundle cart the fee the order is written with, not the zone fee alone", async () => {
  // A bundle belongs to its own supplier, so the checkout screen has to resolve the bundle
  // before it can quote the delivery fee. Without that, the screen quotes 0 and the order
  // refuses every attempt with "Delivery fee changed."
  const shop = migrate(seed()).shop;
  const offer = shop.products
    .flatMap((product) => product.offers ?? [])
    .find(
      (candidate) =>
        candidate.supplier === "kelancare-supply" &&
        candidate.status === "Published" &&
        candidate.stock > 2,
    )!;
  const kit = {
    id: "BND-CHECKOUT",
    version: 1,
    name: "Restorative starter kit",
    supplier: "kelancare-supply" as const,
    price: 500000,
    image: 0,
    status: "Published" as const,
    components: [{ offerId: offer.id, quantity: 1 }],
  };
  const area = shop.zones.find(
    (zone) => zone.parent && zone.enabled && zone.fee !== undefined,
  )!;
  const city = shop.zones.find((zone) => zone.id === area.parent)!;
  const supplierFee = area.fee! + 500;
  const withBundle = {
    ...shop,
    suppliers: shop.suppliers!.map((supplier) =>
      supplier.id === "kelancare-supply"
        ? { ...supplier, fee: supplierFee }
        : { ...supplier, fee: undefined },
    ),
    bundles: [kit],
    cart: [{ id: kit.id, bundleId: kit.id, quantity: 1 }],
  };
  localStorage.setItem("dentora.demo.v1", JSON.stringify(withBundle));
  window.dispatchEvent(new StorageEvent("storage", { key: "dentora.demo.v1" }));
  useCheckoutStore.setState({ gps: "idle", fee: undefined });
  const placed = stored().orders.length;
  mount(Storefront, "#/checkout");
  await fill("Recipient name", "Bundle buyer");
  await fill("Phone number", "01234567890");
  await fill("City", city.name);
  await fill("District", area.name);
  await fill("Street, building and apartment", "25 Sample Street");
  await click("Place demo order");
  // The order is placed, not refused for a delivery fee the screen could not work out.
  expect(stored().orders.length).toBe(placed + 1);
  const order = stored().orders[0];
  expect(order.shipments).toHaveLength(1);
  expect(order.shipments![0].supplier).toBe("kelancare-supply");
  expect(order.shipments![0].deliveryFee).toBe(supplierFee);
  expect(order.items[0].id).toBe(kit.id);
});
