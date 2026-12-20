export const failureCodes = [
  "storage",
  "validation",
  "conflict",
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

export function failure(
  code: FailureCode,
  message: string,
  cause?: unknown,
): Failure {
  return { code, message, cause };
}
