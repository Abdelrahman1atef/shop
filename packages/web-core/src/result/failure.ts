/**
 * Failure is the package's one error shape: a stable machine code, a message
 * that stays English for diagnosis, and the transport facts a screen may need
 * (status, request id, field issues).
 *
 * Screens never render `message`. They render `failureMessageKey(code)` through
 * their own translations, so a library's English wording cannot leak into an
 * Arabic UI.
 */
export const failureCodes = [
  "validation",
  "conflict",
  "unauthorized",
  "forbidden",
  "not_found",
  "rate_limited",
  "network",
  "timeout",
  "cancelled",
  "offline",
  "storage",
  "schema",
  "server",
  "unknown",
] as const;

export type FailureCode = (typeof failureCodes)[number];

export type FieldIssue = {
  /** Dotted path into the submitted payload, "" for the form as a whole. */
  path: string;
  message: string;
};

export type Failure = {
  code: FailureCode;
  /** Diagnostic text. Never rendered as user copy; see failureMessageKey. */
  message: string;
  status?: number;
  requestId?: string;
  retryAfterMs?: number;
  issues?: FieldIssue[];
  cause?: unknown;
};

export function failure(
  code: FailureCode,
  message: string,
  extra: Omit<Failure, "code" | "message"> = {},
): Failure {
  return { code, message, ...extra };
}

/**
 * Translation keys, not copy. A consumer maps them onto its own i18n table; the
 * defaults are stable so a missing translation is obvious, not invisible.
 */
export const defaultFailureKeys: Record<FailureCode, string> = {
  validation: "failure.validation",
  conflict: "failure.conflict",
  unauthorized: "failure.unauthorized",
  forbidden: "failure.forbidden",
  not_found: "failure.not_found",
  rate_limited: "failure.rate_limited",
  network: "failure.network",
  timeout: "failure.timeout",
  cancelled: "failure.cancelled",
  offline: "failure.offline",
  storage: "failure.storage",
  schema: "failure.schema",
  server: "failure.server",
  unknown: "failure.unknown",
};

export function failureMessageKey(
  problem: Failure,
  keys: Record<FailureCode, string> = defaultFailureKeys,
): string {
  return keys[problem.code] ?? keys.unknown;
}

/** True when the failure is the caller's own cancellation, not a real fault. */
export function isCancellation(problem: Failure): boolean {
  return problem.code === "cancelled";
}

/** True for the failures worth offering a "try again" action for. */
export function isRetryableFailure(problem: Failure): boolean {
  return (
    problem.code === "network" ||
    problem.code === "timeout" ||
    problem.code === "rate_limited" ||
    problem.code === "server"
  );
}
