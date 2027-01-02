import {
  failure,
  httpStatusForCode,
  success,
  type ApiErrorCode,
  type FailureEnvelope,
  type SuccessEnvelope,
} from "@shop/contract/envelope";

/**
 * The one place a response body is built. Every route answers through these two helpers, so the
 * envelope the web client unwraps is the same shape on every path, including the failures.
 */
export function ok<T>(data: T, message = ""): SuccessEnvelope<T> {
  return success(data, message);
}

export function fail(code: ApiErrorCode, message: string) {
  return {
    statusCode: httpStatusForCode[code],
    body: failure(code, message) as FailureEnvelope,
  };
}

/** A domain error the routes raise by throwing, caught once by the error handler. */
export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const errors = {
  unauthenticated: (message = "Sign in to continue.") => new ApiError("UNAUTHENTICATED", message),
  forbidden: (message = "You cannot do that.") => new ApiError("FORBIDDEN", message),
  notFound: (message = "Not found.") => new ApiError("NOT_FOUND", message),
  gone: (message: string) => new ApiError("GONE", message),
  conflict: (message: string) => new ApiError("CONFLICT", message),
  /** The request was built by a client whose contract version this server does not serve. */
  versionMismatch: (message: string) => new ApiError("VERSION_MISMATCH", message),
  precondition: (message = "This item changed. Please reopen it.") =>
    new ApiError("PRECONDITION_FAILED", message),
  validation: (message: string) => new ApiError("VALIDATION_ERROR", message),
  rateLimited: (message = "Too many requests. Try again.") => new ApiError("RATE_LIMITED", message),
};
