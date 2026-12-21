import { failure, type Failure } from "./failure";

/**
 * One place that turns "something was thrown" or "the server said 412" into a
 * Failure. Everything above this file deals in Results, so this is the only
 * boundary where a thrown value is allowed to exist.
 */
export function fromHttpStatus(
  status: number,
  message: string,
  extra: { requestId?: string } = {},
): Failure {
  const withStatus = { status, ...extra };
  if (status === 400) return failure("validation", message || "Bad request.", withStatus);
  if (status === 401) return failure("unauthorized", message || "Not signed in.", withStatus);
  if (status === 403) return failure("forbidden", message || "Not allowed.", withStatus);
  if (status === 404) return failure("not_found", message || "Not found.", withStatus);
  if (status === 409) return failure("conflict", message || "Conflicting change.", withStatus);
  if (status === 412) return failure("conflict", message || "Stale copy.", withStatus);
  if (status === 422) return failure("validation", message || "Rejected input.", withStatus);
  if (status === 428) return failure("conflict", message || "Precondition required.", withStatus);
  if (status === 429) return failure("rate_limited", message || "Too many requests.", withStatus);
  if (status >= 500) return failure("server", message || "Server error.", withStatus);
  return failure("unknown", message || `Unexpected status ${status}.`, withStatus);
}

export function toFailure(thrown: unknown): Failure {
  if (isAbort(thrown)) return failure("cancelled", "The request was cancelled.", { cause: thrown });
  if (isQuotaExceeded(thrown)) {
    return failure("storage", "Storage is full; nothing was saved.", { cause: thrown });
  }
  if (thrown instanceof Error) {
    return failure("unknown", thrown.message, { cause: thrown });
  }
  return failure("unknown", "Something went wrong.", { cause: thrown });
}

export function isAbort(thrown: unknown): boolean {
  if (thrown instanceof Error && thrown.name === "AbortError") return true;
  return (
    typeof DOMException !== "undefined" &&
    thrown instanceof DOMException &&
    thrown.name === "AbortError"
  );
}

function isQuotaExceeded(thrown: unknown): boolean {
  return (
    typeof DOMException !== "undefined" &&
    thrown instanceof DOMException &&
    thrown.name === "QuotaExceededError"
  );
}

/**
 * A timeout is its own code, not a network error: the request may well have
 * been applied, so the caller must not silently retry a mutation.
 */
export function timeoutFailure(timeoutMs: number): Failure {
  return failure("timeout", `No answer within ${timeoutMs} ms.`);
}
