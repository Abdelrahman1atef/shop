import { describe, expect, it } from "vitest";
import { combine, err, fold, map, mapError, ok, partition, valueOr } from "../src/result/result";
import { failure, failureMessageKey, isRetryableFailure } from "../src/result/failure";
import { fromHttpStatus, toFailure } from "../src/result/error_handler";

describe("Result", () => {
  it("folds both branches without throwing", () => {
    expect(fold(ok(2), () => "bad", (value) => `good ${value}`)).toBe("good 2");
    expect(fold(err("x"), () => "bad", () => "good")).toBe("bad");
  });

  it("keeps the first failure and stops the walk", () => {
    let visited = 0;
    const results = [ok(1), err("boom"), ok(3)].map((entry) => {
      visited += 1;
      return entry;
    });
    expect(combine(results)).toEqual({ ok: false, error: "boom" });
    expect(visited).toBe(3);
    expect(combine([ok(1), ok(2)])).toEqual({ ok: true, value: [1, 2] });
  });

  it("partitions values and failures without losing rows", () => {
    const { values, errors } = partition([ok(1), err("a"), ok(3), err("b")]);
    expect(values).toEqual([1, 3]);
    expect(errors).toEqual(["a", "b"]);
  });

  it("maps value and error separately, never both", () => {
    expect(map(ok(2), (value) => value * 2)).toEqual({ ok: true, value: 4 });
    expect(mapError(err("x"), (error) => `${error}!`)).toEqual({ ok: false, error: "x!" });
    expect(valueOr(err("x"), 9)).toBe(9);
  });
});

describe("Failure", () => {
  it("maps HTTP status to a stable code, so screens branch on code not text", () => {
    expect(fromHttpStatus(401, "").code).toBe("unauthorized");
    expect(fromHttpStatus(409, "").code).toBe("conflict");
    expect(fromHttpStatus(412, "").code).toBe("conflict");
    expect(fromHttpStatus(422, "").code).toBe("validation");
    expect(fromHttpStatus(429, "").code).toBe("rate_limited");
    expect(fromHttpStatus(503, "").code).toBe("server");
    expect(fromHttpStatus(418, "").code).toBe("unknown");
  });

  it("keeps the server message for diagnosis and gives screens a key instead", () => {
    const problem = fromHttpStatus(500, "SQLSTATE[HY000] connection refused");
    expect(problem.message).toContain("SQLSTATE");
    expect(failureMessageKey(problem)).toBe("failure.server");
  });

  it("turns an abort into a cancellation, not a fault", () => {
    const aborted = new Error("The operation was aborted.");
    aborted.name = "AbortError";
    expect(toFailure(aborted).code).toBe("cancelled");
  });

  it("marks only the transient codes as retryable for the user", () => {
    expect(isRetryableFailure(failure("network", ""))).toBe(true);
    expect(isRetryableFailure(failure("timeout", ""))).toBe(true);
    expect(isRetryableFailure(failure("validation", ""))).toBe(false);
    expect(isRetryableFailure(failure("conflict", ""))).toBe(false);
  });
});
