// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useStore } from "../src/react/use_store";
import { useResource } from "../src/react/use_resource";
import { useForm } from "../src/react/use_form";
import { ErrorBoundary } from "../src/react/error_boundary";
import { trapTabKey } from "../src/react/focus";
import { createStore } from "../src/state/store";
import { createQueryCache } from "../src/cache/query_cache";
import { objectSchema, stringSchema } from "../src/http/schema";
import { failure } from "../src/result/failure";
import { err, ok } from "../src/result/result";

afterEach(cleanup);

describe("useStore", () => {
  it("re-renders on its own slice and not on another", () => {
    const store = createStore({ count: 0, other: 0 });
    let renders = 0;
    function Counter() {
      const count = useStore(store, (value) => value.count);
      renders += 1;
      return <button onClick={() => store.set({ ...store.get(), count: count + 1 })}>{count}</button>;
    }
    render(<Counter />);
    const button = screen.getByRole("button");
    expect(button.textContent).toBe("0");
    fireEvent.click(button);
    expect(button.textContent).toBe("1");
    expect(renders).toBe(2);
  });
});

describe("useResource", () => {
  it("shows loading, then the data", async () => {
    const cache = createQueryCache();
    function Product() {
      const resource = useResource({ cache, cacheKey: "product/1", load: async () => ok({ name: "Brush" }) });
      return <span>{resource.status === "loading" ? "loading" : resource.data?.name}</span>;
    }
    render(<Product />);
    expect(screen.getByText("loading")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Brush")).toBeTruthy());
  });

  it("shows the failure instead of pretending there is data", async () => {
    const cache = createQueryCache();
    function Product() {
      const resource = useResource({
        cache,
        cacheKey: "product/2",
        load: async () => err(failure("network", "down")),
      });
      return <span>{resource.status === "error" ? resource.failure?.code : "ok"}</span>;
    }
    render(<Product />);
    await waitFor(() => expect(screen.getByText("network")).toBeTruthy());
  });
});

describe("useForm", () => {
  const schema = objectSchema({ name: stringSchema({ minLength: 1 }) });

  it("binds a field, blocks an invalid submit and shows the field error with a11y wiring", async () => {
    const submitted = vi.fn(async () => ok(undefined));
    function Form() {
      const form = useForm({ initial: { name: "" }, schema, onSubmit: submitted });
      return (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.submit();
          }}
        >
          <input aria-label="name" {...form.field("name")} />
          {form.errorKey("name") ? <p id="name-error">{form.errorKey("name")}</p> : null}
          <button type="submit">Save</button>
        </form>
      );
    }
    render(<Form />);
    fireEvent.click(screen.getByText("Save"));
    await waitFor(() => expect(screen.getByRole("textbox").getAttribute("aria-invalid")).toBe("true"));
    expect(screen.getByRole("textbox").getAttribute("aria-describedby")).toBe("name-error");
    expect(submitted).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Brush" } });
    fireEvent.click(screen.getByText("Save"));
    await waitFor(() => expect(submitted).toHaveBeenCalledWith({ name: "Brush" }));
  });

  it("shows the server's field error on the field, not as a banner", async () => {
    function Form() {
      const form = useForm({
        initial: { name: "Brush" },
        schema,
        onSubmit: async () => err(failure("validation", "Rejected.", { issues: [{ path: "name", message: "form.duplicate" }] })),
      });
      return (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.submit();
          }}
        >
          <input aria-label="name" {...form.field("name")} />
          <p role="status">{form.errorKey("name") ?? "none"}</p>
          <button type="submit">Save</button>
        </form>
      );
    }
    render(<Form />);
    fireEvent.click(screen.getByText("Save"));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("form.duplicate"));
  });
});

describe("ErrorBoundary", () => {
  function Boom(): never {
    throw new Error("render failed");
  }

  it("shows a fallback with a way out instead of a blank screen", () => {
    const onError = vi.fn();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ErrorBoundary fallback={(error) => <p role="alert">{error.message}</p>} onError={onError}>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert").textContent).toBe("render failed");
    expect(onError).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("clears the caught error when the route moves on", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const fallback = (error: Error) => <p role="alert">{error.message}</p>;
    const { rerender } = render(
      <ErrorBoundary fallback={fallback} resetKey="/a">
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeTruthy();
    rerender(
      <ErrorBoundary fallback={fallback} resetKey="/b">
        <p>fine</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText("fine")).toBeTruthy();
    spy.mockRestore();
  });
});

describe("focus trap", () => {
  it("wraps Tab from the last element back to the first", () => {
    const container = document.createElement("div");
    const first = document.createElement("button");
    const last = document.createElement("button");
    container.append(first, last);
    document.body.append(container);
    last.focus();
    let prevented = false;
    trapTabKey({ key: "Tab", shiftKey: false, preventDefault: () => (prevented = true) }, container);
    expect(prevented).toBe(true);
    expect(document.activeElement).toBe(first);
    container.remove();
  });

  it("leaves Tab alone in the middle of the container", () => {
    const container = document.createElement("div");
    const first = document.createElement("button");
    const last = document.createElement("button");
    container.append(first, last);
    document.body.append(container);
    first.focus();
    let prevented = false;
    trapTabKey({ key: "Tab", shiftKey: false, preventDefault: () => (prevented = true) }, container);
    expect(prevented).toBe(false);
    container.remove();
  });
});
