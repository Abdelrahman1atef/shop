import { err, ok, type Result } from "neverthrow";
import type { Failure } from "./failure";

export { err, ok };
export type { Result };

export type AsyncResult<T> = Promise<Result<T, Failure>>;

/** Local datasources answer immediately; the API path answers later. */
export type MaybeAsyncResult<T> = Result<T, Failure> | AsyncResult<T>;

export function fold<T, U>(
  result: Result<T, Failure>,
  onFailure: (problem: Failure) => U,
  onSuccess: (value: T) => U,
): U {
  return result.match(onSuccess, onFailure);
}

export function valueOr<T>(result: Result<T, Failure>, fallback: T): T {
  return result.isOk() ? result.value : fallback;
}

export function failureOf<T>(result: Result<T, Failure>): Failure | undefined {
  return result.isErr() ? result.error : undefined;
}

export function combine<T>(results: Result<T, Failure>[]): Result<T[], Failure> {
  const values: T[] = [];
  for (const result of results) {
    if (result.isErr()) return err(result.error);
    values.push(result.value);
  }
  return ok(values);
}
