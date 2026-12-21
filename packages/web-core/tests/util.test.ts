import { describe, expect, it, vi } from "vitest";
import { debounce } from "../src/util/debounce";

describe("debounce", () => {
  it("runs once with the last arguments", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const search = debounce(run, 200);
    search("b");
    search("br");
    search("brush");
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(run).toHaveBeenCalledWith("brush");
    expect(run).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("cancels when the screen goes away", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const search = debounce(run, 200);
    search("brush");
    expect(search.pending()).toBe(true);
    search.cancel();
    vi.advanceTimersByTime(500);
    expect(run).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("flushes when the reader submits instead of waiting", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const search = debounce(run, 200);
    search("brush");
    search.flush();
    expect(run).toHaveBeenCalledWith("brush");
    vi.advanceTimersByTime(500);
    expect(run).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
