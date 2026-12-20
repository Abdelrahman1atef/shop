import type { MaybeAsyncResult, Result } from "./result";
import type { Failure } from "./failure";

/** Applies a repository answer now for local data, later for the API path. */
export function settle<T>(
  value: MaybeAsyncResult<T>,
  apply: (result: Result<T, Failure>) => void,
): void {
  if (value instanceof Promise) void value.then(apply);
  else apply(value);
}
