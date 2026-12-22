// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { store } from "@shop/shared/data/shop_storage";
import { writeDemoSnapshot } from "@shop/shared/data/demo/install";
import { sessionStoreFor } from "@shop/shared/state/session";

/**
 * COUNT-FORMAT: a count is written by the same formatter as a price.
 *
 * MONEY-FORMAT keeps prices on `formatMoney`. It could not see a count, so a heading could
 * still print `(4384)` and a stock line `8` in Latin digits beside Arabic-Indic money - the
 * defect NUM-2 left behind on four surfaces. A count reaches the screen two ways, and both
 * are guarded here: interpolated into a translated string (`t("{{count}} in stock", ...)`),
 * and rendered straight into JSX (`<small>({screen.total})</small>`). Either one must hand
 * the value to `number()`, the locale formatter, first.
 */

const root = resolve(__dirname, "..");

/** A count-shaped name: the words a screen uses for a number of things. */
const COUNT_WORDS = /\b(count|counts|total|totals|stock|year|qty|quantity|length|items|results)\b/;
/** A value already handed to a formatter. */
const FORMATTED = /\b(number|formatNumber|money|formatMoney)\s*\(/;
/** A JSX child that is a bare name or a member path: `{screen.total}`, `{counts.packages}`. */
const JSX_CHILD = /\{\s*([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\}/g;
/** `t("... {{count}} ...", { ... })` on one line. */
const INTERPOLATION = /t\(\s*"([^"]*)"\s*,\s*\{([^}]*)\}/;

/** A translated string that takes a count, handed a value that never met the formatter. */
function rawInterpolation(line: string): boolean {
  const match = line.match(INTERPOLATION);
  if (!match) return false;
  if (!/\{\{\s*(count|year|total|size|stock|qty)\s*\}\}/.test(match[1])) return false;
  return !FORMATTED.test(match[2]);
}

/** A count rendered into a screen without the formatter, in either shape. */
function rawCount(line: string): boolean {
  if (/^\s*import\b/.test(line)) return false;
  if (rawInterpolation(line)) return true;
  for (const match of line.matchAll(JSX_CHILD)) {
    const value = match[1];
    // `count={8}` is a prop the component formats itself; only a rendered child counts.
    if (/[A-Za-z_$][\w$-]*=\s*$/.test(line.slice(0, match.index))) continue;
    // `{{count}}` is a placeholder inside a translated string, not a rendered child.
    if (line[match.index - 1] === "{" || line[match.index + match[0].length] === "}") continue;
    if (!COUNT_WORDS.test(value)) continue;
    if (FORMATTED.test(value)) continue;
    return true;
  }
  return false;
}

function sources(): { path: string; text: string }[] {
  const files: { path: string; text: string }[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name)) {
        files.push({ path: relative(root, path), text: readFileSync(path, "utf8") });
      }
    }
  };
  walk(join(root, "apps"));
  walk(join(root, "packages"));
  return files;
}

const LATIN = /[0-9]/;
const ARABIC_INDIC = /[\u0660-\u0669]/;

let apps: {
  Storefront: () => ReactElement;
  Admin: () => ReactElement;
  Supplier: () => ReactElement;
};

beforeAll(async () => {
  // Arabic is what a first visit gets; the URL override pins it for this file, because the
  // language is read once when i18next starts.
  history.replaceState(null, "", "/?lang=ar");
  localStorage.setItem("dentora.language", "ar");
  apps = {
    Storefront: (await import("../apps/customer-web/src/App")).Storefront,
    Admin: (await import("../apps/admin-web/src/App")).Admin,
    Supplier: (await import("../apps/supplier-web/src/App")).Supplier,
  };
});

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
afterEach(cleanup);

describe("COUNT-FORMAT", () => {
  it("COUNT-FORMAT the catalog heading counts in Arabic-Indic digits", async () => {
    history.replaceState(null, "", "/?lang=ar#/Shop%20all");
    render(<apps.Storefront />);
    const count = await waitFor(() => {
      const node = document.querySelector(".catalog-heading h1 small");
      expect(node?.textContent).toBeTruthy();
      return node as HTMLElement;
    });
    expect(count.textContent).toMatch(ARABIC_INDIC);
    expect(count.textContent).not.toMatch(LATIN);
  });

  it("COUNT-FORMAT the kits page counts its years and its stock in Arabic-Indic digits", async () => {
    // Kits live in the demo dataset the storefront is launched with, not in the bare seed.
    // Kits live in the generated marketplace the storefront is launched with, not in the
    // small hand-written seed, so this test installs it the way the app's boot does.
    await writeDemoSnapshot({ products: 400, force: true });
    expect((store.snapshot().bundles ?? []).length).toBeGreaterThan(0);
    history.replaceState(null, "", "/?lang=ar#/kits");
    render(<apps.Storefront />);
    await waitFor(() => expect(document.querySelectorAll(".kit-card").length).toBeGreaterThan(0));
    const years = [...document.querySelectorAll(".shopping-flow h2")].map((h) => h.textContent ?? "");
    expect(years.length).toBeGreaterThan(0);
    for (const year of years) {
      expect(year).toMatch(ARABIC_INDIC);
      expect(year).not.toMatch(LATIN);
    }
    const stock = [...document.querySelectorAll(".kit-card small")].map((s) => s.textContent ?? "");
    for (const line of stock) expect(line).not.toMatch(LATIN);
  });

  it("COUNT-FORMAT both staff apps count their package filters in Arabic-Indic digits", async () => {
    for (const App of [apps.Admin, apps.Supplier]) {
      history.replaceState(null, "", "/?lang=ar#/packages");
      cleanup();
      store.send("reset", store.snapshot());
      // The staff apps are gated; this file loads them dynamically on purpose, so the role is
      // set through the store rather than through the helper that imports them statically.
      sessionStoreFor(App === apps.Admin ? "admin" : "supplier")
        .getState()
        .signInDebug();
      render(<App />);
      await waitFor(() =>
        expect(document.querySelectorAll(".order-filters button").length).toBe(3),
      );
      const chips = [...document.querySelectorAll(".order-filters button")].map(
        (b) => b.textContent ?? "",
      );
      for (const chip of chips) {
        expect(chip).toMatch(ARABIC_INDIC);
        expect(chip).not.toMatch(LATIN);
      }
    }
  });

  it("COUNT-FORMAT no screen renders a count or interpolates one without the formatter", () => {
    const offenders: string[] = [];
    for (const file of sources()) {
      file.text.split("\n").forEach((line, at) => {
        if (rawCount(line)) offenders.push(file.path + ":" + (at + 1) + "  " + line.trim());
      });
    }
    expect(offenders).toEqual([]);
  });

  it("COUNT-FORMAT the guard would catch the shapes it forbids", () => {
    // The two lines this guard exists for, exactly as they read before the fix.
    expect(rawCount("            <small>({screen.total})</small>")).toBe(true);
    expect(rawCount('{t("{{count}} in stock", { count: room })}')).toBe(true);
    expect(rawCount('{t("Year {{year}}", { year })}')).toBe(true);
    expect(rawCount("                  <small>{rows.length}</small>")).toBe(true);
    // And it leaves alone what is already formatted, a prop, and a count of something else.
    expect(rawCount("            <small>({number(screen.total)})</small>")).toBe(false);
    expect(rawCount('{t("{{count}} in stock", { count: number(room) })}')).toBe(false);
    expect(rawCount('          title={t("Product photo")}')).toBe(false);
    expect(rawCount("          <SkeletonCards count={8} />")).toBe(false);
    expect(rawCount('import { AccountingProvider } from "@shop/shared/x";')).toBe(false);
  });
});
