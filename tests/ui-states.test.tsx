import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { AppErrorBoundary, StatePanel } from "@shop/core/ui";
import { failure } from "@shop/core/result/failure";
import { store } from "@shop/shared/data/shop_storage";
import { useShopStore } from "@shop/shared/state/shop_store";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { ShopGate } from "@shop/shared/presentation/widgets/ShopGate";

/**
 * UI-STATES: one place decides what a screen shows while loading, when it
 * fails and when it is empty. These tests hold the rule that matters: an empty
 * result is only reachable from success, and a failure never reads as empty.
 */

const ready = { status: "success" } as const;
const loading = { status: "loading" } as const;
const broken = {
  status: "error",
  failure: failure("network", "The server did not answer."),
} as const;

afterEach(cleanup);

describe("UI-STATES ScreenState", () => {
  it("shows the loading case and neither the empty copy nor the content", () => {
    render(
      <ScreenState
        screen={loading}
        loading={<p>Loading products…</p>}
        empty
        emptyTitle="No products found."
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

  it("shows the failure with its message and a working retry", () => {
    const retry = vi.fn();
    render(
      <ScreenState
        screen={broken}
        loading={<p>Loading products…</p>}
        empty
        emptyTitle="No products found."
        errorTitle="We could not load the products."
        onRetry={retry}
        retryLabel="Retry"
      >
        <p>rows</p>
      </ScreenState>,
    );
    const panel = screen.getByRole("alert");
    expect(panel.textContent).toContain("We could not load the products.");
    expect(panel.textContent).toContain("The server did not answer.");
    expect(screen.queryByText("No products found.")).toBeNull();
    expect(screen.queryByText("rows")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("shows the empty case only after success", () => {
    render(
      <ScreenState
        screen={ready}
        loading={<p>Loading products…</p>}
        empty
        emptyTitle="No products found."
        emptyAction={{ label: "Shop all", onClick: () => undefined }}
        errorTitle="We could not load the products."
      >
        <p>rows</p>
      </ScreenState>,
    );
    expect(screen.getByText("No products found.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Shop all" })).toBeTruthy();
    expect(screen.queryByText("rows")).toBeNull();
  });

  it("renders the content on success with rows", () => {
    render(
      <ScreenState
        screen={ready}
        loading={<p>Loading products…</p>}
        empty={false}
        errorTitle="We could not load the products."
      >
        <p>rows</p>
      </ScreenState>,
    );
    expect(screen.getByText("rows")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("UI-STATES StatePanel", () => {
  it("marks loading as busy and announces it politely", () => {
    render(<StatePanel tone="loading" title="Loading…" />);
    const panel = screen.getByRole("status");
    expect(panel.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("announces empty without claiming to be busy", () => {
    render(<StatePanel tone="empty" title="Nothing here yet." />);
    const panel = screen.getByRole("status");
    expect(panel.getAttribute("aria-busy")).toBeNull();
  });

  it("interrupts with an error and offers the action", () => {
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
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(again).toHaveBeenCalledTimes(1);
  });
});

describe("UI-STATES ShopGate", () => {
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

  it("renders the app once the session is ready", () => {
    render(
      <ShopGate>
        <p>the app</p>
      </ShopGate>,
    );
    expect(screen.getByText("the app")).toBeTruthy();
  });

  it("shows the session failure instead of throwing", () => {
    render(
      <ShopGate>
        <p>the app</p>
      </ShopGate>,
    );
    act(() => {
      useShopStore.setState({
        screen: {
          status: "error",
          failure: failure("storage", "Local storage unavailable."),
        },
      });
    });
    const panel = screen.getByRole("alert");
    expect(panel.textContent).toContain("We could not open the store.");
    expect(panel.textContent).toContain("Local storage unavailable.");
    expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
    expect(screen.queryByText("the app")).toBeNull();
  });
});

describe("UI-STATES AppErrorBoundary", () => {
  it("shows the error panel instead of a blank screen", () => {
    const logged = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    function Bomb(): never {
      throw new Error("boom");
    }
    render(
      <AppErrorBoundary
        title="Something went wrong."
        detail="This screen could not be shown."
        actionLabel="Reload"
        onReload={() => undefined}
      >
        <Bomb />
      </AppErrorBoundary>,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Something went wrong.",
    );
    expect(screen.getByRole("button", { name: "Reload" })).toBeTruthy();
    logged.mockRestore();
  });
});
