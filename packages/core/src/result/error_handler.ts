import { failure, type Failure, type FailureCode } from "./failure";

export class AppError extends Error {
  readonly code: FailureCode;

  constructor(message: string, code: FailureCode = "validation") {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

export function toFailure(error: unknown): Failure {
  if (error instanceof AppError) {
    return failure(error.code, error.message, error);
  }
  if (error instanceof DOMException && error.name === "QuotaExceededError") {
    return failure(
      "storage",
      "Storage is full. No changes were saved.",
      error,
    );
  }
  if (error instanceof DOMException) {
    return failure("storage", "Local storage unavailable.", error);
  }
  if (error instanceof Error) {
    return failure("unknown", error.message, error);
  }
  return failure("unknown", "Something went wrong.", error);
}

export function messageOf(problem: Failure): string {
  return problem.message;
}
