/**
 * Result is the only way a fallible operation reports failure here.
 *
 * A thrown error has no type, so no caller can be made to handle it and a
 * `catch` three frames up silently changes behaviour. A Result carries the
 * failure in the type, which is what makes "no raw response, no raw throw"
 * enforceable instead of aspirational.
 */
export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export type AsyncResult<T, E> = Promise<Result<T, E>>;

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}

export function isOk<T, E>(result: Result<T, E>): result is { ok: true; value: T } {
  return result.ok;
}

export function isErr<T, E>(result: Result<T, E>): result is { ok: false; error: E } {
  return !result.ok;
}

export function fold<T, E, U>(
  result: Result<T, E>,
  onError: (error: E) => U,
  onValue: (value: T) => U,
): U {
  return result.ok ? onValue(result.value) : onError(result.error);
}

export function valueOr<T, E>(result: Result<T, E>, fallback: T): T {
  return result.ok ? result.value : fallback;
}

export function errorOf<T, E>(result: Result<T, E>): E | undefined {
  return result.ok ? undefined : result.error;
}

export function map<T, E, U>(result: Result<T, E>, transform: (value: T) => U): Result<U, E> {
  return result.ok ? ok(transform(result.value)) : result;
}

export function mapError<T, E, F>(result: Result<T, E>, transform: (error: E) => F): Result<T, F> {
  return result.ok ? result : err(transform(result.error));
}

export function andThen<T, E, U>(
  result: Result<T, E>,
  next: (value: T) => Result<U, E>,
): Result<U, E> {
  return result.ok ? next(result.value) : result;
}

/** Collects results in order: the first failure wins and stops the walk. */
export function combine<T, E>(results: readonly Result<T, E>[]): Result<T[], E> {
  const values: T[] = [];
  for (const result of results) {
    if (!result.ok) return result;
    values.push(result.value);
  }
  return ok(values);
}

/** Splits results into values and failures, keeping every row. */
export function partition<T, E>(
  results: readonly Result<T, E>[],
): { values: T[]; errors: E[] } {
  const values: T[] = [];
  const errors: E[] = [];
  for (const result of results) {
    if (result.ok) values.push(result.value);
    else errors.push(result.error);
  }
  return { values, errors };
}
