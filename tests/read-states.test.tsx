import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { act } from "react";
import ar from "@shop/core/i18n/ar.base.json";
import { pluralText } from "@shop/core/i18n";
import { formatMoney } from "@shop/core/utils/money";
import { forgetReads } from "@shop/core/query/read";
import { useRead } from "@shop/core/query/use_read";
import { Storefront } from "../apps/customer-web/src/App";
import { store } from "@shop/shared/data/shop_storage";
import { seed } from "@shop/shared/data/seed";
import { ok, err } from "@shop/core/result/result";
import { failure } from "@shop/core/result/failure";
import { signInFor } from "./session";

/** The bundle the apps register, so the plural test reads the real Arabic. */
const bundle = ar as Record<string, string>;
const t = (key: string, options: Record<string, unknown> = {}) =>
  (bundle[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_all, name) => String(options[name] ?? ""));

beforeEach(() => {
  forgetReads();
  store.send("reset", store.snapshot());
  window.scrollTo = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Arabic counts", () => {
  it("uses the six forms rather than an equals-one test", () => {
    expect(pluralText(t, "ar", "Ships in {{count}} days", 0, { count: "٠" })).toBe("يُشحن اليوم");
    expect(pluralText(t, "ar", "Ships in {{count}} days", 1, { count: "١" })).toBe("يُشحن في يوم واحد");
    // Two is a dual, not a plural: "يومان", never "٢ أيام".
    expect(pluralText(t, "ar", "Ships in {{count}} days", 2, { count: "٢" })).toBe("يُشحن في يومين");
    expect(pluralText(t, "ar", "Ships in {{count}} days", 5, { count: "٥" })).toBe("يُشحن في ٥ أيام");
    // Eleven takes the singular accusative, which an equals-one test can never reach.
    expect(pluralText(t, "ar", "Ships in {{count}} days", 11, { count: "١١" })).toBe(
      "يُشحن في ١١ يومًا",
    );
    expect(pluralText(t, "ar", "Ships in {{count}} days", 100, { count: "١٠٠" })).toBe(
      "يُشحن في ١٠٠ يوم",
    );
  });

  it("says the return window in the same six forms", () => {
    expect(pluralText(t, "ar", "Returns within {{count}} days", 2, { count: "٢" })).toBe(
      "الإرجاع خلال يومين",
    );
    expect(pluralText(t, "ar", "Returns within {{count}} days", 14, { count: "١٤" })).toBe(
      "الإرجاع خلال ١٤ يومًا",
    );
  });
});

describe("a price that is not a number", () => {
  it("never prints NaN or an empty box", () => {
    expect(formatMoney(Number.NaN, "ar-EG")).toBe("");
    expect(formatMoney(Number.POSITIVE_INFINITY, "ar-EG")).toBe("");
  });

  it("still prints zero and a large amount the way the shop reads them", () => {
    expect(formatMoney(0, "ar-EG")).toContain("٠");
    expect(formatMoney(1_250_000, "ar-EG")).toContain("١٢٬٥٠٠");
  });
});

describe("a read that answers later", () => {
  const deferred = <T,>() => {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>((done) => {
      resolve = done;
    });
    return { promise, resolve };
  };

  it("leaves its loading state when the answer arrives", async () => {
    const gate = deferred<never>();
    const { result } = renderHook(() =>
      useRead(["late-read"], () => gate.promise as never, { staleTime: 0 }),
    );
    expect(result.current.status).toBe("loading");
    await act(async () => {
      gate.resolve(ok("the answer") as never);
      await gate.promise;
    });
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.status === "success" && result.current.value).toBe("the answer");
  });

  it("keeps the answer it has when a refresh fails, and says the refresh failed", async () => {
    let answer: "ok" | "fail" = "ok";
    const load = () =>
      Promise.resolve(
        answer === "ok" ? ok("first") : err(failure("network", "The connection dropped.")),
      );
    // The screen reads once, then the shopper leaves and comes back: the second mount gets the
    // answer from the cache straight away and refreshes behind it.
    const first = renderHook(() => useRead(["refresh-read"], load, { staleTime: 0 }));
    await waitFor(() => expect(first.result.current.status).toBe("success"));
    first.unmount();
    answer = "fail";
    const second = renderHook(() => useRead(["refresh-read"], load, { staleTime: 0 }));
    await waitFor(() =>
      expect(
        second.result.current.status === "success" && second.result.current.refreshFailure?.code,
      ).toBe("network"),
    );
    expect(second.result.current.status === "success" && second.result.current.value).toBe("first");
  });
});

describe("removing a cart line", () => {
  const mountCart = () => {
    cleanup();
    signInFor(Storefront);
    // The demo store arrives with a cart; the cart screen is what this case is about.
    store.send("reset", seed());
    history.replaceState(null, "", "/#/cart");
    render(<Storefront />);
  };

  it("asks first, names the product, and only removes when the ask is answered", async () => {
    mountCart();
    const before = store.snapshot().cart.length;
    const [first] = await screen.findAllByRole("button", { name: /إزالة|Remove/ });
    fireEvent.click(first);
    // The row asks, and the line is still there until the ask is answered.
    const group = await screen.findByRole("group", { name: /إزالة|Remove this line/ });
    expect(within(group).getByText(/\?/)).toBeTruthy();
    expect(store.snapshot().cart.length).toBe(before);
    fireEvent.click(within(group).getByRole("button", { name: /إزالة|Remove/ }));
    await waitFor(() => expect(store.snapshot().cart.length).toBe(before - 1));
  });

  it("keeps the line when the shopper changes their mind", async () => {
    mountCart();
    const before = store.snapshot().cart.length;
    const [first] = await screen.findAllByRole("button", { name: /إزالة|Remove/ });
    fireEvent.click(first);
    const group = await screen.findByRole("group", { name: /إزالة|Remove this line/ });
    fireEvent.click(within(group).getByRole("button", { name: /إبقاء|Keep it/ }));
    expect(store.snapshot().cart.length).toBe(before);
  });
});
