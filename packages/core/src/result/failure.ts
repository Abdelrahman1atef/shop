export const failureCodes = [
  "storage",
  "validation",
  "conflict",
  "versionMismatch",
  "unavailable",
  "network",
  "unknown",
] as const;

export type FailureCode = (typeof failureCodes)[number];

export type Failure = {
  code: FailureCode;
  message: string;
  cause?: unknown;
};

/**
 * The copy for each failure code, as an i18n key.
 *
 * A failure's `message` is written by the layer that produced it, in English,
 * and can carry a library's wording. Screens render this key instead, so the
 * Arabic UI never shows an English line, and the raw message stays in `cause`
 * for diagnosis.
 */
const failureKeys: Record<FailureCode, string> = {
  storage: "Local storage unavailable. Changes are temporary.",
  validation: "Some details were not valid. Check them and try again.",
  conflict: "This item changed. Please reopen it.",
  versionMismatch: "This page is out of date. Reload it and place the order again.",
  unavailable: "This is not available right now.",
  network: "The server did not answer. Try again.",
  unknown: "Something went wrong.",
};

export function failureMessageKey(problem: Failure): string {
  return failureKeys[problem.code] ?? failureKeys.unknown;
}

export function failure(
  code: FailureCode,
  message: string,
  cause?: unknown,
): Failure {
  return { code, message, cause };
}
