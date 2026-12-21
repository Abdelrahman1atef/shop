import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { ApiError, errors } from "./envelope.js";

/**
 * Idempotent commands: the same key and the same body answers with the stored response and does
 * not write twice; the same key with a different body is a mistake worth refusing, not a second
 * write.
 */
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export type CommandResult = { status: number; body: unknown };

export type IdempotentInput = {
  key: string | undefined;
  route: string;
  userId?: string;
  body: unknown;
};

export async function runIdempotent(
  prisma: PrismaClient,
  input: IdempotentInput,
  run: () => Promise<CommandResult>,
): Promise<CommandResult> {
  if (!input.key) {
    // No key means the caller accepts a repeat as a second command; the routes that matter send one.
    return run();
  }
  const requestHash = sha256(JSON.stringify(input.body ?? null));
  const existing = await prisma.idempotencyKey.findUnique({
    where: { key_route: { key: input.key, route: input.route } },
  });
  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw new ApiError(
        "IDEMPOTENCY_KEY_REUSED",
        "This request key was already used for a different request.",
      );
    }
    return { status: existing.status, body: existing.body };
  }

  const result = await run();
  try {
    await prisma.idempotencyKey.create({
      data: {
        key: input.key,
        route: input.route,
        userId: input.userId ?? null,
        requestHash,
        status: result.status,
        body: result.body as never,
      },
    });
  } catch (error) {
    // Two requests with one key raced; the loser replays the winner's answer.
    const raced = await prisma.idempotencyKey.findUnique({
      where: { key_route: { key: input.key, route: input.route } },
    });
    if (!raced) throw error;
    if (raced.requestHash !== requestHash) {
      throw new ApiError(
        "IDEMPOTENCY_KEY_REUSED",
        "This request key was already used for a different request.",
      );
    }
    return { status: raced.status, body: raced.body };
  }
  return result;
}

/**
 * ETag / If-Match on a versioned row. A read answers with a weak ETag built from the row's
 * version; a write must echo it, and a stale one is refused rather than silently overwriting
 * somebody else's change.
 */
export function etagFor(kind: string, version: number): string {
  return `W/"${kind}-${version}"`;
}

export function assertIfMatch(
  ifMatch: string | string[] | undefined,
  kind: string,
  currentVersion: number,
): void {
  const header = Array.isArray(ifMatch) ? ifMatch[0] : ifMatch;
  if (!header) throw errors.precondition("Send If-Match with the version you are editing.");
  const accepted = header.split(",").map((value) => value.trim());
  if (!accepted.includes(etagFor(kind, currentVersion)) && !accepted.includes("*")) {
    throw errors.precondition("This item changed. Please reopen it.");
  }
}
