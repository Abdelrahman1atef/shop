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
import type { ReactNode } from "react";
import { Admin } from "../apps/admin-web/src/App";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { seed } from "@shop/shared/data/seed";
import { shopSchema, type Shop } from "@shop/shared/domain/shop";
import { deriveCustomers } from "@shop/shared/domain/customers";
import { signInFor } from "./session";

/**
 * PEOPLE-UI: the two management screens, in the language a person reads them in.
 *
 * A customer only exists because an order does, so every case here starts from a shop that has
 * one, then checks what the admin screen shows, what the buttons write, and what the storefront
 * refuses once a number is blocked.
 */

const CLINIC = "01000000000";

/** One delivered order from the clinic, plus the catalogue offers the supplier screen needs. */
function shopWithPeople(): Shop {
  const base = seed();
  return {
    ...base,
    products: base.products.map((row) =>
      row.id !== "D101"
        ? row
        : {
            ...row,
            offers: [
              {
                id: "D101@nile-supply",
                productId: "D101",
                supplier: "nile-supply",
                price: 125000,
                stock: 40,
                sku: "D101-NIL",
                status: "Published" as const,
                version: 1,
              },
              {
                id: "D101@cairo-dental",
                productId: "D101",
                supplier: "cairo-dental",
                price: 130000,
                stock: 6,
                sku: "D101-CAI",
                status: "Hidden" as const,
                version: 1,
              },
            ],
          },
    ),
    orders: [
      {
        id: "1050",
        date: "2026-12-15",
        stage: "Delivered",
        cases: [],
        deliveryFee: 2500,
        delivery: {
          id: "clinic-1",
          label: "Nile Smile Dental Clinic",
          recipient: "Dr. Nour Hassan",
          phone: CLINIC,
          city: "Cairo",
          district: "Maadi",
          address: "12 El Nasr Street",
          notes: "",
        },
        shipments: [
          {
            supplier: "nile-supply",
            stage: "Delivered",
            deliveryFee: 2500,
            feeSource: "zone",
            items: [
              {
                offerId: "D101@nile-supply",
                productId: "D101",
                supplier: "nile-supply",
                sku: "D101-NIL",
                name: "Filtek Universal Composite A2",
                image: 0,
                price: 125000,
                quantity: 2,
              },
            ],
            returns: [],
          },
        ],
        items: [
          {
            id: "D101",
            offerId: "D101@nile-supply",
            name: "Filtek Universal Composite A2",
            image: 0,
            price: 125000,
            quantity: 2,
            owner: "admin" as const,
          },
        ],
      },
      ...base.orders,
    ],
  };
}


/** The same clinic with six orders of different sizes, so the panel's total can be checked. */
function shopWithRepeatCustomer(): Shop {
  const base = shopWithPeople();
  const first = base.orders[0]!;
  const more = [1, 2, 3, 4, 5].map((index) => ({
    ...first,
    id: String(1050 + index),
    date: `2026-1${index}-0${index}`,
    deliveryFee: 2500 + index * 500,
    shipments: first.shipments!.map((shipment) => ({
      ...shipment,
      items: shipment.items.map((item) => ({
        ...item,
        quantity: index,
      })),
    })),
    items: first.items.map((item) => ({ ...item, quantity: index })),
  }));
  return { ...base, orders: [...more, ...base.orders] };
}

const amount = (text: string) => Number(text.replace(/[^0-9.]/g, ""));

function install(shop: Shop) {
  localStorage.setItem("dentora.demo.v1", JSON.stringify(shop));
  window.dispatchEvent(new StorageEvent("storage", { key: "dentora.demo.v1" }));
}

function mountAt(hash: string, app: ReactNode) {
  cleanup();
  signInFor(app);
  history.replaceState(null, "", hash);
  render(app);
}

const stored = () => shopSchema.parse(JSON.parse(localStorage.getItem("dentora.demo.v1")!));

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

it("PEOPLE-UI lists the people who ordered, opens one, and blocks the number", async () => {
  install(shopWithPeople());
  mountAt("/#/customers", <Admin />);
  expect(await screen.findByRole("heading", { name: "Customers" })).toBeTruthy();
  expect(screen.getAllByText("Dr. Nour Hassan").length).toBeGreaterThan(0);
  expect(screen.getAllByText("01000000000").length).toBeGreaterThan(0);

  fireEvent.click(
    await screen.findByRole("button", { name: /Dr\. Nour Hassan/ }),
  );
  const detail = await screen.findByRole("region", { name: "Customer details" });
  expect(await within(detail).findByText("12 El Nasr Street")).toBeTruthy();
  expect(await within(detail).findByText("#1050")).toBeTruthy();

  fireEvent.click(await within(detail).findByRole("button", { name: "Block" }));
  await waitFor(async () =>
    expect(stored().customers).toEqual([
      {
        phone: "+201000000000",
        status: "blocked",
        note: "",
        updatedAt: expect.any(String),
      },
    ]),
  );
  expect(await within(detail).findByText("Blocked")).toBeTruthy();

  fireEvent.change(await within(detail).findByLabelText("Note"), {
    target: { value: "Calls before dispatch" },
  });
  fireEvent.click(await within(detail).findByRole("button", { name: "Save note" }));
  await waitFor(async () =>
    expect(stored().customers[0]!.note).toBe("Calls before dispatch"),
  );
});

it("PEOPLE-UI searches by name and by the digits of a number", async () => {
  install(shopWithPeople());
  mountAt("/#/customers", <Admin />);
  const search = await screen.findByRole("searchbox", { name: "Search customers" });
  fireEvent.change(search, { target: { value: "٠١٠٠" } });
  expect(screen.getAllByText("Dr. Nour Hassan").length).toBeGreaterThan(0);
  fireEvent.change(search, { target: { value: "999" } });
  expect(await screen.findByText("No customers match this search.")).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "Clear search" }));
  expect(screen.getAllByText("Dr. Nour Hassan").length).toBeGreaterThan(0);
});

it("PEOPLE-UI writes the same screen in Arabic, with Arabic-Indic digits", async () => {
  install(shopWithPeople());
  await i18n.changeLanguage("ar");
  mountAt("/?lang=ar#/customers", <Admin />);
  expect(await screen.findByRole("heading", { name: "العملاء" })).toBeTruthy();
  expect(screen.getAllByText("١ عميل").length).toBeGreaterThan(0);
  fireEvent.click(await screen.findByRole("button", { name: /Dr\. Nour Hassan/ }));
  const detail = await screen.findByRole("region", { name: "بيانات العميل" });
  expect(await within(detail).findByText("إجمالي الشراء")).toBeTruthy();
  // 2 × 1250 + 25 delivery = 2525 EGP, in Arabic-Indic digits.
  expect(within(detail).getAllByText(/٢٬٥٢٥/).length).toBeGreaterThan(0);
});

it("PEOPLE-UI refuses a blocked number at the checkout, before the button is pressed", async () => {
  const shop = shopWithPeople();
  install({
    ...shop,
    customers: [
      { phone: "+201000000000", status: "blocked", note: "" },
    ],
    cart: [{ id: "D101", quantity: 1 }],
  });
  mountAt("/#/checkout", <Storefront />);
  fireEvent.change(await screen.findByLabelText("Phone number"), {
    target: { value: CLINIC },
  });
  expect(
    await screen.findByText(
      "This phone number is blocked. Contact the store to place an order.",
    ),
  ).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: /Place demo order/ }));
  expect(store.snapshot().orders.length).toBe(shop.orders.length);
});

it("PEOPLE-UI says the same refusal in Arabic", async () => {
  const shop = shopWithPeople();
  install({
    ...shop,
    customers: [
      { phone: "+201000000000", status: "blocked", note: "" },
    ],
    cart: [{ id: "D101", quantity: 1 }],
  });
  await i18n.changeLanguage("ar");
  mountAt("/?lang=ar#/checkout", <Storefront />);
  fireEvent.change(await screen.findByLabelText("رقم الهاتف"), {
    target: { value: CLINIC },
  });
  expect(
    await screen.findByText("رقم الهاتف هذا محظور. تواصل مع المتجر لتنفيذ الطلب."),
  ).toBeTruthy();
});

it("PEOPLE-UI suspends a supplier from the roster, which takes its offers off the shelf", async () => {
  install(shopWithPeople());
  mountAt("/#/suppliers", <Admin />);
  // The roster is its own chunk, so the cards arrive with it.
  const card = (await screen.findByText("Nile Supply")).closest(
    ".supplier-card",
  ) as HTMLElement;
  // The card counts what the supplier lists and what it has sold.
  expect(await within(card).findByText("Products")).toBeTruthy();
  expect(await within(card).findByText("Revenue")).toBeTruthy();

  fireEvent.click(await within(card).findByRole("button", { name: "Suspend" }));
  await waitFor(async () => {
    const saved = stored();
    expect(
      saved.suppliers!.find((row) => row.id === "nile-supply")!.status,
    ).toBe("suspended");
    const offers = saved.products.flatMap((row) => row.offers ?? []);
    expect(
      offers.find((offer) => offer.id === "D101@nile-supply")!.status,
    ).toBe("Hidden");
    // An offer that was already hidden was not the suspension's doing and stays as it was.
    expect(
      offers.find((offer) => offer.id === "D101@cairo-dental")!.status,
    ).toBe("Hidden");
  });
  expect(await screen.findByText("Suspended")).toBeTruthy();

  fireEvent.click(await screen.findByRole("button", { name: "Resume" }));
  await waitFor(async () => {
    const saved = stored();
    expect(
      saved.suppliers!.find((row) => row.id === "nile-supply")!.status,
    ).toBe("active");
    const offers = saved.products.flatMap((row) => row.offers ?? []);
    expect(
      offers.find((offer) => offer.id === "D101@nile-supply")!.status,
    ).toBe("Published");
    expect(
      offers.find((offer) => offer.id === "D101@cairo-dental")!.status,
    ).toBe("Hidden");
  });
});

it("PEOPLE-UI derives the customer the same way the store saved it", async () => {
  const shop = shopWithPeople();
  const customers = deriveCustomers(shopSchema.parse(shop));
  expect(customers).toHaveLength(1);
  expect(customers[0]!.name).toBe("Dr. Nour Hassan");
  expect(customers[0]!.spent).toBe(252500);
});

it("PEOPLE-UI the panel's spend equals the sum of the orders the panel lists", async () => {
  install(shopWithRepeatCustomer());
  mountAt("/#/customers", <Admin />);
  fireEvent.click(await screen.findByRole("button", { name: /Dr\. Nour Hassan/ }));
  const detail = await screen.findByRole("region", { name: "Customer details" });
  const facts = [...detail.querySelectorAll(".customer-facts div")];
  const spent = facts
    .map((row) => [row.querySelector("dt")!.textContent, row.querySelector("dd")!.textContent])
    .find(([term]) => term === "Spent")!;
  const orders = [...detail.querySelectorAll(".customer-orders li")].map((row) =>
    amount(row.querySelector("bdi")!.textContent!),
  );
  expect(orders.length).toBe(6);
  expect(amount(spent[1]!)).toBe(
    Math.round(orders.reduce((sum, value) => sum + value, 0) * 100) / 100,
  );
});
