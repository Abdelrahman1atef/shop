import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { apply } from "@shop/shared/data/shop_commands";
import { returnPolicyFor, supplierSchema } from "@shop/shared/domain/suppliers";

beforeEach(() => {
  history.replaceState({}, "", "/");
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

const arDigits = (value: number) =>
  String(value).replace(/[0-9]/g, (digit) => "٠١٢٣٤٥٦٧٨٩"[Number(digit)]);

it("RETURN-WINDOW prints the supplier's own window, in the reader's language", async () => {
  const shop = store.snapshot();
  const product = shop.products.find(
    (p) => p.status === "Published" && (p.offers ?? []).length > 0,
  )!;
  const supplier = shop.suppliers!.find(
    (row) => row.id === product.offers![0].supplier,
  )!;
  render(<Storefront />);
  cleanup();
  history.replaceState({}, "", "/#/product/" + product.id);
  render(<Storefront />);
  const facts = await waitFor(() => {
    const node = document.querySelector(".delivery-facts");
    if (!node) throw new Error("the delivery facts are not on screen yet");
    return node as HTMLElement;
  });
  expect(facts).toBeTruthy();
  expect(facts.textContent).toContain(String(supplier.returnWindowDays));
  // The sentence beside the number carries no number of its own to contradict it.
  expect(facts.textContent).toContain(returnPolicyFor(supplier, "en"));
  expect(returnPolicyFor(supplier, "en")).not.toMatch(/\d/);
  expect(returnPolicyFor(supplier, "ar")).not.toMatch(/[0-9٠-٩]/);
});

it("RETURN-WINDOW follows the admin's window and says nothing when the supplier wrote nothing", async () => {
  const shop = store.snapshot();
  const product = shop.products.find(
    (p) => p.status === "Published" && (p.offers ?? []).length > 0,
  )!;
  const supplier = shop.suppliers!.find(
    (row) => row.id === product.offers![0].supplier,
  )!;
  const changed = apply(shop, {
    type: "supplier",
    role: "admin",
    supplier: supplierSchema.parse({
      ...supplier,
      returnWindowDays: 45,
      returnPolicy: "",
      returnPolicyAr: "",
    }),
  });
  store.send("reset", store.snapshot());
  // Write the changed supplier through the same command the admin screen uses.
  store.send(
    {
      type: "supplier",
      role: "admin",
      supplier: changed.suppliers!.find((row) => row.id === supplier.id)!,
    },
    store.snapshot(),
  );
  history.replaceState({}, "", "/#/product/" + product.id);
  render(<Storefront />);
  const facts = await waitFor(() => {
    const node = document.querySelector(".delivery-facts");
    if (!node) throw new Error("the delivery facts are not on screen yet");
    return node as HTMLElement;
  });
  expect(facts.textContent).toContain("45");
  expect(facts.querySelectorAll("small").length).toBe(0);
});

it("RETURN-WINDOW every supplier leaves the day count to the window line", async () => {
  // One home for the number: `returnWindowDays`, which the screen prints as "N-day return
  // window". A sentence that repeats it is a second source of truth that can drift.
  const suppliers = store.snapshot().suppliers ?? [];
  expect(suppliers.length).toBeGreaterThan(2);
  for (const supplier of suppliers) {
    expect(supplier.returnWindowDays).toBeGreaterThan(0);
    expect(supplier.returnPolicy).not.toMatch(/[0-9]/);
    expect(supplier.returnPolicyAr).not.toMatch(/[0-9\u0660-\u0669]/);
  }
});

it("RETURN-WINDOW prints each supplier's own window on its product page", async () => {
  const shop = store.snapshot();
  const seen = new Set<string>();
  for (const product of shop.products) {
    const offer = (product.offers ?? [])[0];
    if (!offer || product.status !== "Published") continue;
    const supplier = shop.suppliers!.find((row) => row.id === offer.supplier);
    if (!supplier || seen.has(supplier.id)) continue;
    seen.add(supplier.id);
    cleanup();
    history.replaceState({}, "", "/#/product/" + product.id);
    render(<Storefront />);
    const facts = await waitFor(() => {
    const node = document.querySelector(".delivery-facts");
    if (!node) throw new Error("the delivery facts are not on screen yet");
    return node as HTMLElement;
  });
    expect(facts).toBeTruthy();
    expect(facts.textContent).toContain(String(supplier.returnWindowDays));
    expect(facts.textContent).toContain(returnPolicyFor(supplier, "en"));
    expect(facts.textContent).not.toMatch(/[0-9]+ days of delivery/);
  }
  // Every seller the sample store actually sells from, so the window and the sentence were
  // read per record rather than from one.
  const sellers = new Set(
    shop.products
      .filter((p) => p.status === "Published")
      .map((p) => (p.offers ?? [])[0]?.supplier)
      .filter(Boolean),
  );
  expect(seen.size).toBe(sellers.size);
  expect(seen.size).toBeGreaterThanOrEqual(2);
});

it("RETURN-WINDOW shows the Arabic sentence and Arabic-Indic digits in Arabic", async () => {
  const shop = store.snapshot();
  const product = shop.products.find(
    (p) => p.status === "Published" && (p.offers ?? []).length > 0,
  )!;
  const supplier = shop.suppliers!.find(
    (row) => row.id === product.offers![0].supplier,
  )!;
  history.replaceState({}, "", "/#/product/" + product.id);
  render(<Storefront />);
  fireEvent.click(await screen.findByRole("button", { name: /العربية/ }));
  await new Promise((r) => setTimeout(r, 0));
  const facts = await waitFor(() => {
    const node = document.querySelector(".delivery-facts");
    if (!node) throw new Error("the delivery facts are not on screen yet");
    return node as HTMLElement;
  });
  expect(facts.textContent).toContain(arDigits(supplier.returnWindowDays));
  expect(facts.textContent).toContain(returnPolicyFor(supplier, "ar"));
  expect(facts.textContent).not.toContain(returnPolicyFor(supplier, "en"));
});
