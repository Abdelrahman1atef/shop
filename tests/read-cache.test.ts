import { beforeEach, describe, expect, it, vi } from "vitest";
import { ok, type Result } from "@shop/core/result/result";
import type { Failure } from "@shop/core/result/failure";
import { forgetReads, isReading, readThrough } from "@shop/core/query/read";

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

beforeEach(() => {
  forgetReads();
});

describe("READ-CACHE one answer per question", () => {
  it("serves a fresh answer without asking the repository again", () => {
    const load = vi.fn(() => ok(1));
    expect(readThrough(["catalog", "all"], load, { staleTime: 1_000 })).toEqual(ok(1));
    expect(readThrough(["catalog", "all"], load, { staleTime: 1_000 })).toEqual(ok(1));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("keeps a different key a different answer", () => {
    const load = vi.fn((value: number) => ok(value));
    readThrough(["catalog", "gloves"], () => load(1), { staleTime: 1_000 });
    readThrough(["catalog", "masks"], () => load(2), { staleTime: 1_000 });
    expect(load).toHaveBeenCalledTimes(2);
    expect(readThrough(["catalog", "masks"], () => load(3), { staleTime: 1_000 })).toEqual(ok(2));
  });

  it("joins a read that is already in flight instead of starting a second one", async () => {
    type Answer = Result<string, Failure>;
    let release: (value: Answer) => void = () => {};
    const load = vi.fn(
      () =>
        new Promise<Answer>((done) => {
          release = done;
        }),
    );
    const first = readThrough(["orders", "mine"], load);
    const second = readThrough(["orders", "mine"], load);
    expect(isReading(["orders", "mine"])).toBe(true);
    release(ok("order-1") as Answer);
    await expect(first).resolves.toEqual(ok("order-1"));
    await expect(second).resolves.toEqual(ok("order-1"));
    expect(load).toHaveBeenCalledTimes(1);
    expect(isReading(["orders", "mine"])).toBe(false);
  });

  it("answers a stale entry immediately and refreshes it behind the caller", async () => {
    let value = 1;
    const load = vi.fn(() => ok(value));
    readThrough(["catalog", "gloves"], load, { staleTime: 5 });
    await wait(15);
    value = 2;
    // The caller keeps the answer it already had...
    expect(readThrough(["catalog", "gloves"], load, { staleTime: 5 })).toEqual(ok(1));
    // ...and the read behind it has already run.
    expect(load).toHaveBeenCalledTimes(2);
    expect(readThrough(["catalog", "gloves"], load, { staleTime: 5 })).toEqual(ok(2));
  });

  it("does not revalidate a stale entry when the read is fresh again", async () => {
    const load = vi.fn(() => ok(1));
    readThrough(["catalog", "gloves"], load, { staleTime: 1_000 });
    await wait(5);
    readThrough(["catalog", "gloves"], load, { staleTime: 1_000 });
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("drops a read the screen no longer wants", async () => {
    const controller = new AbortController();
    const load = vi.fn(() => wait(10).then(() => ok("late")));
    const pending = readThrough(["catalog", "search", "glove"], load, {
      signal: controller.signal,
    }) as Promise<unknown>;
    controller.abort();
    await expect(pending).rejects.toThrow(/cancelled/i);
  });

  it("refuses to start a read for a signal that has already fired", async () => {
    const controller = new AbortController();
    controller.abort();
    const load = vi.fn(() => ok(1));
    const answer = readThrough(["catalog", "gloves"], load, { signal: controller.signal });
    await expect(answer).rejects.toThrow(/cancelled/i);
    expect(load).not.toHaveBeenCalled();
  });

  it("forgets one branch of the cache and leaves the rest", () => {
    const load = vi.fn((value: number) => ok(value));
    readThrough(["catalog", "gloves"], () => load(1), { staleTime: 1_000 });
    readThrough(["orders", "mine"], () => load(2), { staleTime: 1_000 });
    forgetReads(["catalog"]);
    readThrough(["catalog", "gloves"], () => load(3), { staleTime: 1_000 });
    readThrough(["orders", "mine"], () => load(4), { staleTime: 1_000 });
    expect(load.mock.calls.map((call) => call[0])).toEqual([1, 2, 3]);
  });
});
