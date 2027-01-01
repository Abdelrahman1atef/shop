import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { ApiError, errors } from "./envelope.js";

/**
 * Idempotent commands: the same key and the same body answers with the stored response and does
 * not write twice; the same key with a different body is a mistake worth refusing, not a second
 * write.
 *
 * The key is claimed *before* the command runs, not written after it. Writing it afterwards
 * leaves open exactly the hole this exists to close: two submits arrive together, neither finds
 * a key, both run the command, and the shop holds two orders. So the first caller inserts the
 * key in an in-progress state, and the second one waits for that row to settle and then answers
 * with the same body the first one got.
 *
 * A command that refuses releases its key. A refusal is not an answer worth replaying, and the
 * corrected retry that follows it has to be able to run.
 */
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** A claimed key whose command has not answered yet. No HTTP status is zero, so it cannot clash. */
const IN_PROGRESS = 0;
/** How long a second caller waits for the first one to settle: 50 × 100ms. */
const REPLAY_ATTEMPTS = 50;
const REPLAY_WAIT_MS = 100;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
  const key = input.key;
  // No key means the caller accepts a repeat as a second command; the routes that matter send one.
  if (!key) return run();

  const requestHash = sha256(JSON.stringify(input.body ?? null));
  const where = { key_route: { key, route: input.route } };

  const reused = () =>
    new ApiError(
      "IDEMPOTENCY_KEY_REUSED",
      "This request key was already used for a different request.",
    );

  /** Takes the key, or reports that somebody else holds it. */
  const claim = async (): Promise<boolean> => {
    try {
      await prisma.idempotencyKey.create({
        data: {
          key,
          route: input.route,
          userId: input.userId ?? null,
          requestHash,
          status: IN_PROGRESS,
          body: {},
        },
      });
      return true;
    } catch (error) {
      // The unique index refused the insert, which means a row is there. If it is not, the
      // failure was something else and the caller should see it.
      const existing = await prisma.idempotencyKey.findUnique({ where });
      if (!existing) throw error;
      return false;
    }
  };

  for (let attempt = 0; attempt < REPLAY_ATTEMPTS; attempt += 1) {
    if (await claim()) {
      try {
        const result = await run();
        await prisma.idempotencyKey.update({
          where,
          data: { status: result.status, body: result.body as never },
        });
        return result;
      } catch (error) {
        await prisma.idempotencyKey
          .deleteMany({ where: { key, route: input.route } })
          .catch(() => undefined);
        throw error;
      }
    }

    const existing = await prisma.idempotencyKey.findUnique({ where });
    // The other caller refused and released the key: take it and run.
    if (!existing) continue;
    if (existing.requestHash !== requestHash) throw reused();
    if (existing.status !== IN_PROGRESS) {
      return { status: existing.status, body: existing.body };
    }
    await wait(REPLAY_WAIT_MS);
  }

  throw new ApiError("CONFLICT", "That request is still being processed. Try again.");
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
