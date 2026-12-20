// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { store } from "@shop/shared/data/shop_storage";
import { firstLetterInScript } from "@shop/core/i18n/initials";
import { Storefront } from "../apps/customer-web/src/App";

/**
 * BATCH 6: the mobile nav, the empty search, and the avatar letter.
 *
 * 1. The collection links scroll in their own box; the category control and the language
 *    switch keep their place beside them instead of scrolling away under them.
 * 2. A search that finds nothing offers a way out of the search, not a link to the same
 *    empty result, and it really clears the query.
 * 3. The avatar letter comes from the name in the current script.
 */

const root = resolve(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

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

describe("BATCH 6 avatar letter", () => {
  it("BATCH 6 takes the first letter in the script the name is written in", () => {
    expect(firstLetterInScript("Super admin")).toBe("S");
    expect(firstLetterInScript("Nile Supply")).toBe("N");
    expect(firstLetterInScript("مدير المتجر")).toBe("م");
    expect(firstLetterInScript("متجر النيل")).toBe("م");
  });

  it("BATCH 6 gives no letter at all for a name in neither script", () => {
    expect(firstLetterInScript("123")).toBeNull();
    expect(firstLetterInScript("")).toBeNull();
  });
});

describe("BATCH 6 mobile nav", () => {
  it("BATCH 6 only the collection links scroll, and the fixed controls do not shrink", () => {
    const css = read("apps/customer-web/src/styles/shop.css");
    const narrow = css.slice(css.indexOf("@media (max-width: 780px)"));
    expect(narrow).toContain("overflow: visible;");
    expect(narrow).toContain(".navigation {");
    expect(narrow).toContain("overflow-x: auto;");
    expect(narrow).toContain("nav > .all,");
    expect(narrow).toContain("flex: none;");
    expect(narrow).toContain(".navigation[data-scrollable]");
  });
});

describe("BATCH 6 empty search", () => {
  it("BATCH 6 a search with no matches offers to clear the search", async () => {
    history.replaceState(null, "", "/#/search?q=zzzzzz");
    render(<Storefront />);
    const clear = await screen.findByRole("button", { name: "Clear search" });
    expect(screen.getAllByRole("button", { name: "Shop all" }).length).toBeGreaterThan(0);
    fireEvent.click(clear);
    await waitFor(() => {
      expect(window.location.hash).not.toContain("q=");
    });
    // The empty-search state is gone and the field is empty again.
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
    });
    expect(
      (screen.getByRole("searchbox") as HTMLInputElement).value,
    ).toBe("");
  });
});
