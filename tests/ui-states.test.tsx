import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  Outlet,
  RouterProvider,
  createMemoryRouter,
  type RouteObject,
} from "react-router";
import {
  AppErrorBoundary,
  SkeletonCards,
  SkeletonGroup,
  SkeletonRows,
  SkeletonText,
  StatePanel,
} from "@shop/core/ui";
import {
  failureCodes,
  failure,
  failureMessageKey,
} from "@shop/core/result/failure";
import { store } from "@shop/shared/data/shop_storage";
import { useShop } from "@shop/shared/state/use_shop";
import { useShopStore } from "@shop/shared/state/shop_store";
import {
  ScreenState,
  type ScreenStatus,
} from "@shop/shared/presentation/widgets/ScreenState";
import { ShopGate } from "@shop/shared/presentation/widgets/ShopGate";
import { RouteErrorView } from "@shop/shared/presentation/widgets/RouteErrorView";
import type { CatalogState } from "../apps/customer-web/src/features/catalog/state/catalog_states";
import type { ProductsState } from "@shop/shared/features/products/state/products_states";

/**
 * UI-STATES: one place decides what a screen shows while loading, when it
 * fails and when it is empty. These tests hold the rules that matter: an empty
 * result is only reachable from success, a failure never reads as empty, the
 * copy a person sees comes from a translation key rather than an English
 * message from the layer below, and the states are actually announced.
 */

const ready = { status: "success" } as const;
const loading = { status: "loading" } as const;
const broken = {
  status: "error",
  failure: failure("network", "connect ECONNREFUSED 127.0.0.1:443"),
} as const;

afterEach(cleanup);

describe("UI-STATES ScreenState", () => {
  it("shows the loading case and neither the empty copy nor the content", () => {
    render(
      <ScreenState
        screen={loading}
        loading={<p>Loading products…</p>}
        empty={{ title: "No products found." }}
        errorTitle="We could not load the products."
      >
        <p>rows</p>
      </ScreenState>,
    );
    expect(screen.getByText("Loading products…")).toBeTruthy();
    expect(screen.queryByText("No products found.")).toBeNull();
    expect(screen.queryByText("rows")).toBeNull();
    expect(screen.queryByText("We could not load the products.")).toBeNull();
  });

  it("shows the failure with translated copy and a working retry", () => {
    const retry = vi.fn();
    render(
      <ScreenState
        screen={broken}
        loading={<p>Loading products…</p>}
        empty={{ title: "No products found." }}
        errorTitle="We could not load the products."
        onRetry={retry}
        retryLabel="Retry"
      >
        <p>rows</p>
      </ScreenState>,
    );
    const panel = screen.getByRole("alert");
    expect(panel.textContent).toContain("We could not load the products.");
    expect(panel.textContent).toContain(
      "The server did not answer. Try again.",
    );
    expect(panel.textContent).not.toContain("ECONNREFUSED");
    expect(screen.queryByText("No products found.")).toBeNull();
    expect(screen.queryByText("rows")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("shows the empty case only after success, with its copy and action", () => {
    render(
      <ScreenState
        screen={ready}
        loading={<p>Loading products…</p>}
        empty={{
          title: "No products found.",
          detail: "Try a different search.",
          action: { label: "Shop all", onClick: () => undefined },
        }}
        errorTitle="We could not load the products."
      >
        <p>rows</p>
      </ScreenState>,
    );
    expect(screen.getByText("No products found.")).toBeTruthy();
    expect(screen.getByText("Try a different search.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Shop all" })).toBeTruthy();
    expect(screen.queryByText("rows")).toBeNull();
  });

  it("renders the content on success with rows and no empty copy", () => {
    render(
      <ScreenState
        screen={ready}
        loading={<p>Loading products…</p>}
        errorTitle="We could not load the products."
      >
        <p>rows</p>
      </ScreenState>,
    );
    expect(screen.getByText("rows")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("announces the loading case a screen actually uses, through its skeleton", async () => {
    render(
      <ScreenState
        screen={loading}
        loading={
          <SkeletonGroup label="Loading products…">
            <SkeletonCards count={2} />
          </SkeletonGroup>
        }
        errorTitle="We could not load the products."
      >
        <p>rows</p>
      </ScreenState>,
    );
    const region = screen.getByRole("status");
    expect(region.textContent).toBe("");
    await waitFor(() => expect(region.textContent).toBe("Loading products…"));
  });

  it("accepts the state unions the features already build", () => {
    const catalog: CatalogState = { status: "success", products: [], total: 0 };
    const products: ProductsState = {
      status: "error",
      failure: failure("storage", "quota"),
    };
    const catalogScreen: ScreenStatus = catalog;
    const productsScreen: ScreenStatus = products;
    expect(catalogScreen.status).toBe("success");
    expect(productsScreen.status).toBe("error");
  });
});

describe("UI-STATES StatePanel", () => {
  it("announces loading through a region that receives its text after mounting", async () => {
    render(<StatePanel tone="loading" title="Loading products…" />);
    const region = document.querySelector(".sr-only");
    expect(region?.getAttribute("role")).toBe("status");
    expect(region?.textContent).toBe("");
    await waitFor(() => expect(region?.textContent).toBe("Loading products…"));
  });

  it("announces empty the same way, and does not claim to be busy", async () => {
    render(<StatePanel tone="empty" title="Nothing here yet." />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      document.querySelector(".state-panel")?.getAttribute("aria-busy"),
    ).toBeNull();
    await waitFor(() =>
      expect(document.querySelector(".sr-only")?.textContent).toBe(
        "Nothing here yet.",
      ),
    );
  });

  it("interrupts with an error, without a second live region", () => {
    const again = vi.fn();
    render(
      <StatePanel
        tone="error"
        title="Something went wrong."
        detail="Reload to try again."
        action={{ label: "Reload", onClick: again }}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Something went wrong.",
    );
    expect(document.querySelector(".sr-only")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(again).toHaveBeenCalledTimes(1);
  });
});

describe("UI-STATES skeletons", () => {
  it("announces its label through a region that receives the text after mounting", async () => {
    render(
      <SkeletonGroup label="Loading products…">
        <SkeletonText lines={2} />
      </SkeletonGroup>,
    );
    const region = screen.getByRole("status");
    expect(region.getAttribute("aria-busy")).toBeNull();
    expect(region.textContent).toBe("");
    await waitFor(() => expect(region.textContent).toBe("Loading products…"));
  });

  it("hides the blocks from assistive tech", () => {
    render(
      <SkeletonGroup label="Loading products…">
        <SkeletonText lines={3} />
      </SkeletonGroup>,
    );
    const blocks = document.querySelectorAll(".skeleton-block");
    expect(blocks.length).toBe(3);
    blocks.forEach((block) =>
      expect(block.getAttribute("aria-hidden")).toBe("true"),
    );
  });

  it("stands in on the same grid the content uses", () => {
    render(<SkeletonCards count={4} />);
    expect(
      document.querySelectorAll(".grid-cards .skeleton-block").length,
    ).toBe(4);
  });

  it("renders record rows", () => {
    render(<SkeletonRows count={3} />);
    expect(
      document.querySelectorAll(".skeleton-rows .skeleton-block").length,
    ).toBe(3);
  });
});

describe("UI-STATES ShopGate", () => {
  function Consumer() {
    const { shop } = useShop();
    return <p>{shop.products.length} products</p>;
  }

  beforeEach(() => {
    act(() => {
      useShopStore.getState().sync();
    });
  });

  afterEach(() => {
    act(() => {
      store.send("reset", store.snapshot());
      useShopStore.getState().sync();
    });
  });

  it("keeps the useShop throw unreachable for a screen that reads the session", () => {
    render(
      <ShopGate>
        <Consumer />
      </ShopGate>,
    );
    expect(screen.getByText(/\d+ products/)).toBeTruthy();
  });

  it("shows the session failure instead of rendering a consumer that would throw", () => {
    render(
      <ShopGate>
        <Consumer />
      </ShopGate>,
    );
    act(() => {
      useShopStore.setState({
        screen: {
          status: "error",
          failure: failure("storage", "QuotaExceededError"),
        },
      });
    });
    const panel = screen.getByRole("alert");
    expect(panel.textContent).toContain("We could not open the store.");
    expect(panel.textContent).toContain(
      "Local storage unavailable. Changes are temporary.",
    );
    expect(panel.textContent).not.toContain("QuotaExceededError");
    // The panel retries the boot in place rather than reloading the page: in API mode the
    // failure it reports is usually a catalogue read that never answered, and a reload would
    // throw away a store that is otherwise fine.
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
    expect(screen.queryByText(/\d+ products/)).toBeNull();
  });
});

describe("UI-STATES AppErrorBoundary", () => {
  const logged = () =>
    vi.spyOn(console, "error").mockImplementation(() => undefined);

  it("catches a failing provider, says where it fired, and logs it", () => {
    const spy = logged();
    function BrokenProvider(): never {
      throw new Error("provider boom");
    }
    render(
      <AppErrorBoundary
        app="storefront"
        title="Something went wrong."
        detail="This screen could not be shown."
        actionLabel="Reload"
        onReload={() => undefined}
      >
        <BrokenProvider />
      </AppErrorBoundary>,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Something went wrong.",
    );
    // The boundary prints the label it was given, not one of its own.
    expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
    const lines = spy.mock.calls.map((call) => String(call[0]));
    expect(
      lines.some((line) =>
        line.includes("[storefront] unhandled UI error at /"),
      ),
      `no boundary log in: ${lines.join(" | ")}`,
    ).toBe(true);
    spy.mockRestore();
  });

  it("clears the caught error when the route changes", () => {
    const spy = logged();
    function Bomb(): never {
      throw new Error("boom");
    }
    const { rerender } = render(
      <AppErrorBoundary
        app="admin"
        resetKey="#/products"
        title="Something went wrong."
        actionLabel="Reload"
        onReload={() => undefined}
      >
        <Bomb />
      </AppErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeTruthy();
    rerender(
      <AppErrorBoundary
        app="admin"
        resetKey="#/orders"
        title="Something went wrong."
        actionLabel="Reload"
        onReload={() => undefined}
      >
        <p>recovered</p>
      </AppErrorBoundary>,
    );
    expect(screen.getByText("recovered")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    spy.mockRestore();
  });
});

describe("UI-STATES route errors", () => {
  it("keeps the shell and the history when a screen throws", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    function Bomb(): never {
      throw new Error("screen boom");
    }
    const routes: RouteObject[] = [
      {
        path: "/",
        element: (
          <div>
            <h1>shell</h1>
            <Outlet />
          </div>
        ),
        children: [
          {
            errorElement: <RouteErrorView />,
            children: [{ index: true, element: <Bomb /> }],
          },
        ],
      },
    ];
    render(
      <RouterProvider
        router={createMemoryRouter(routes, { initialEntries: ["/"] })}
      />,
    );
    expect(screen.getByText("shell")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain(
      "This screen could not be shown.",
    );
    expect(
      screen.getByRole("button", { name: "Back to the start" }),
    ).toBeTruthy();
    spy.mockRestore();
  });
});

describe("UI-STATES failure copy", () => {
  it("maps every failure code to Arabic copy that the base bundle holds", () => {
    const root = resolve(__dirname, "..");
    const base = JSON.parse(
      readFileSync(join(root, "packages/core/src/i18n/ar.base.json"), "utf8"),
    ) as Record<string, string>;
    for (const code of failureCodes) {
      const key = failureMessageKey(failure(code, "raw english message"));
      expect(key, `no key for ${code}`).toBeTruthy();
      expect(base[key], `no Arabic for ${code}: ${key}`).toBeTruthy();
    }
  });
});
