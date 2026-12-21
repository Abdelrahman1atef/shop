// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  defaultSuppliers,
  returnPolicyFor,
  type Supplier,
} from "@shop/shared/domain/suppliers";
import { demoSellers } from "@shop/shared/data/demo/suppliers";

/**
 * SUPPLIER-LANGUAGES: a supplier's own sentences exist in both languages.
 *
 * The order page prints the supplier's return policy under the shipment, in the
 * reader's language. When the Arabic side was missing there was nothing to fall
 * back to but the English sentence, which put an English line inside an Arabic
 * page. That is a data gap, so it is checked here, at the data, rather than
 * discovered on a screen: every supplier the demo can produce, and every
 * built-in, must carry both values and neither may be blank.
 */

function missing(list: Supplier[], field: "returnPolicy" | "returnPolicyAr") {
  return list
    .filter((supplier) => !supplier[field] || !supplier[field].trim())
    .map((supplier) => `${supplier.id} has no ${field}`);
}

describe("SUPPLIER-LANGUAGES every supplier speaks both", () => {
  it("SUPPLIER-LANGUAGES the built-in suppliers carry both sentences", () => {
    const built = defaultSuppliers();
    expect(built.length).toBeGreaterThan(0);
    expect(missing(built, "returnPolicy")).toEqual([]);
    expect(missing(built, "returnPolicyAr")).toEqual([]);
  });

  it("SUPPLIER-LANGUAGES every generated demo supplier carries both sentences", () => {
    // The demo roster is deterministic, so this covers exactly what a shopper sees.
    for (const count of [4, 12, 40]) {
      const roster = demoSellers(count);
      expect(roster.length).toBeGreaterThanOrEqual(count);
      expect(missing(roster, "returnPolicy")).toEqual([]);
      expect(missing(roster, "returnPolicyAr")).toEqual([]);
    }
  });

  it("SUPPLIER-LANGUAGES asks for the reader's own sentence, in both directions", () => {
    for (const supplier of demoSellers(12)) {
      expect(returnPolicyFor(supplier, "ar")).toBe(supplier.returnPolicyAr);
      expect(returnPolicyFor(supplier, "en")).toBe(supplier.returnPolicy);
      // The Arabic sentence is Arabic, not the English one dressed up.
      expect(/[\u0600-\u06FF]/.test(returnPolicyFor(supplier, "ar"))).toBe(true);
    }
  });
});
