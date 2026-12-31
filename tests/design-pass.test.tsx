// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { store } from "@shop/shared/data/shop_storage";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { formatNumber } from "@shop/core/utils/number";
import { templates } from "@shop/shared/domain/options";
import { demoShop } from "@shop/shared/data/demo/index";

/**
 * DESIGN-PASS: the two things this pass changes, each checked where a person sees it.
 *
 * 1. Numbers: one formatter, Arabic-Indic digits in Arabic and Latin in English.
 * 2. Option vocabulary: every option name and value the catalogue can show has Arabic, and the
 *    seeded Arabic product names are composed from Arabic words only.
 */

const root = resolve(__dirname, "..");
const base = JSON.parse(
  readFileSync(join(root, "packages/core/src/i18n/ar.base.json"), "utf8"),
) as Record<string, string>;
// The three apps register this bundle globally in `packages/core/src/i18n/index.ts`.
const market = JSON.parse(
  readFileSync(join(root, "packages/core/src/i18n/market-ar.json"), "utf8"),
) as Record<string, string>;
const registered = { ...market, ...base };

/** Values that are codes, sizes or brands on purpose: they read the same in both languages. */
const staysLatin = /^([A-Z0-9][A-Z0-9./ ×]*|[0-9][0-9./ ]*|KaVo MULTIflex)$/;

describe("DESIGN-PASS number formatting", () => {
  it("DESIGN-PASS writes Arabic-Indic digits in Arabic and Latin digits in English", () => {
    expect(formatNumber(4384, "ar-EG")).toBe("٤٬٣٨٤");
    expect(formatNumber(4384, "en-EG")).toBe("4,384");
    expect(formatNumber(4, "ar-EG")).toBe("٤");
    expect(formatNumber(4, "en-EG")).toBe("4");
  });
});

describe("DESIGN-PASS option vocabulary", () => {
  it("DESIGN-PASS every option name and word value has an Arabic entry", () => {
    const missing: string[] = [];
    for (const groups of Object.values(templates)) {
      for (const group of groups) {
        if (!(group.name in registered)) missing.push(group.name);
        for (const value of group.values) {
          if (staysLatin.test(value)) continue;
          if (!(value in registered)) missing.push(value);
        }
      }
    }
    expect(missing.sort()).toEqual([]);
  });

  it("DESIGN-PASS the seeded Arabic names carry no English option words", () => {
    const shop = demoShop({ products: 400 });
    const vocabulary = new Set<string>();
    for (const groups of Object.values(templates)) {
      for (const group of groups) {
        vocabulary.add(group.name);
        for (const value of group.values) vocabulary.add(value);
      }
    }
    const words = [...vocabulary].filter(
      (word) => /[A-Za-z]/.test(word) && !staysLatin.test(word),
    );
    const leaks = shop.products
      .filter((p) => p.ar && words.some((word) => p.ar!.includes(word)))
      .map((p) => p.ar!);
    expect(leaks.slice(0, 5)).toEqual([]);
  });

  it("DESIGN-PASS a pack size in an Arabic name is written in Arabic-Indic digits", () => {
    const shop = demoShop({ products: 400 });
    const packed = shop.products.filter((p) => p.ar?.includes("عبوة"));
    expect(packed.length).toBeGreaterThan(0);
    const latinAfterPack = packed.filter((p) => /عبوة\s+\d/.test(p.ar!));
    expect(latinAfterPack.slice(0, 5)).toEqual([]);
  });
});

describe("DESIGN-PASS the option vocabulary reaches the screen", () => {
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
  afterEach(() => cleanup());

  it("DESIGN-PASS the Arabic product page shows the option names in Arabic", async () => {
    history.replaceState(null, "", "/?lang=ar#/product/D101");
    const { Storefront } = await import("../apps/customer-web/src/App");
    render(<Storefront />);
    expect((await screen.findAllByText(/درجة اللون/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/شكل العبوة/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Delivery format/)).toBeNull();
    expect(screen.queryByText(/^Shade$/)).toBeNull();
  });

  it("DESIGN-PASS the Arabic product page writes stock and quantity in Arabic-Indic digits", async () => {
    history.replaceState(null, "", "/?lang=ar#/product/D101");
    const { Storefront } = await import("../apps/customer-web/src/App");
    render(<Storefront />);
    const stock = await screen.findByText(/متوفر/);
    expect(stock.textContent).toMatch(/^[\u0660-\u0669\u066C]+ متوفر$/);
    // The product's own control, not the quantity controls the related cards below it carry.
    const purchase = screen.getByRole("region", { name: "تفاصيل المنتج" });
    const stepper = within(purchase).getByLabelText("الكمية");
    expect(stepper.textContent).toMatch(/^[\u0660-\u0669]+$/);
    expect(screen.queryByText(/\b97 متوفر/)).toBeNull();
  });

  it("DESIGN-PASS the offer badge writes its percentage in Arabic-Indic digits", async () => {
    history.replaceState(null, "", "/?lang=ar#/search");
    const { Storefront } = await import("../apps/customer-web/src/App");
    render(<Storefront />);
    const badges = await screen.findAllByText(/%/);
    const percent = badges.map((b) => b.textContent ?? "").filter((t) => /%/.test(t));
    expect(percent.length).toBeGreaterThan(0);
    for (const value of percent) {
      expect(value).toMatch(/^[−\u0660-\u0669]+%$/);
    }
  });
});
