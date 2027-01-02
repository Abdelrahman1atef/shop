import { z } from "zod";

/**
 * The one response shape every endpoint answers with, borrowed from the API this project
 * compared itself to: `{status, message, data}` on success, `{status:false, message, code}`
 * on failure. The web client already unwraps exactly this shape.
 */
export const apiErrorCodes = [
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "GONE",
  "CONFLICT",
  "PRECONDITION_FAILED",
  "RATE_LIMITED",
  "IDEMPOTENCY_KEY_REUSED",
  "VERSION_MISMATCH",
  "UNAVAILABLE",
  "INTERNAL",
] as const;
export type ApiErrorCode = (typeof apiErrorCodes)[number];

export const failureEnvelopeSchema = z.object({
  status: z.literal(false),
  message: z.string(),
  code: z.enum(apiErrorCodes),
  data: z.null(),
});
export type FailureEnvelope = z.infer<typeof failureEnvelopeSchema>;

/** The success envelope for a given payload. */
export function successEnvelope<T extends z.ZodType>(data: T) {
  return z.object({ status: z.literal(true), message: z.string(), data });
}

export type SuccessEnvelope<T> = { status: true; message: string; data: T };

export function success<T>(data: T, message = ""): SuccessEnvelope<T> {
  return { status: true, message, data };
}

export function failure(
  code: ApiErrorCode,
  message: string,
): FailureEnvelope {
  return { status: false, message, code, data: null };
}

/** Every failure the web client has to tell apart, mapped to the status that carries it. */
export const httpStatusForCode: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 422,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  GONE: 410,
  CONFLICT: 409,
  PRECONDITION_FAILED: 412,
  RATE_LIMITED: 429,
  IDEMPOTENCY_KEY_REUSED: 422,
  // The client and the server disagree about the shape of the order request. Its own status so a
  // support person can tell it from a cart that genuinely changed.
  VERSION_MISMATCH: 426,
  UNAVAILABLE: 503,
  INTERNAL: 500,
};
