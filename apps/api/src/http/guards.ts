import { createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { ApiError, errors } from "./envelope.js";

/**
 * Idempotent commands: the same key and the same body answers with the stored response and does
 * not write twice; the same key with a different body is a mistake worth refusing, not a second
 * write.
 *
 * Three things make this safe, and each one closes a hole a simpler version leaves open:
 *
 * 1. **The key is claimed before the command runs.** Writing it afterwards means two submits
 *    arriving together both find no key and both run the command.
 * 2. **A command that writes settles the answer inside its own transaction** (`settle`), so the
 *    order and the answer commit together or not at all. Writing the answer afterwards leaves a
 *    window where the write has committed and the answer has not: the browser retries a 500, the
 *    key looks free, and the shop holds two orders.
 * 3. **The key belongs to one caller.** The row records the user, and a replay checks it, so a
 *    second customer who happens to send the same client-chosen key is refused rather than handed
 *    the first customer's answer.
 *
 * A command that refuses releases its key: a refusal is not an answer worth replaying, and the
 * corrected retry that follows it has to be able to run. A claim left behind by a process that
 * died is reclaimed after `STALE_CLAIM_MS`, which is longer than any command's transaction, so a
 * live transaction can never be displaced and a dead one cannot hold a key forever.
 */
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** A claimed key whose command has not answered yet. No HTTP status is zero, so it cannot clash. */
const IN_PROGRESS = 0;
/** How long a second caller waits for the first one to settle: 50 × 100ms. */
const REPLAY_ATTEMPTS = 50;
const REPLAY_WAIT_MS = 100;
/**
 * When a claim is old enough to be certainly dead. Every command's transaction is bounded well
 * below this (the order write allows itself 15 seconds), so a claim this old cannot belong to
 * work still in flight, and with the answer written inside the transaction it cannot hide a
 * committed write either.
 */
const STALE_CLAIM_MS = 60_000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type CommandResult = { status: number; body: unknown };

export type IdempotentInput = {
  key: string | undefined;
  route: string;
  userId?: string;
  body: unknown;
};

export type IdempotentSettlement = {
  /**
   * Write the answer onto the key row inside the transaction that produced it. A command that
   * writes anything must call this, in that transaction, before it commits.
   */
  settle: (tx: Prisma.TransactionClient, result: CommandResult) => Promise<void>;
};

export async function runIdempotent(
  prisma: PrismaClient,
  input: IdempotentInput,
  run: (settlement: IdempotentSettlement) => Promise<CommandResult>,
): Promise<CommandResult> {
  const key = input.key;
  // No key means the caller accepts a repeat as a second command; the routes that matter send one.
  if (!key) return run({ settle: async () => undefined });

  const requestHash = sha256(JSON.stringify(input.body ?? null));
  const userId = input.userId ?? null;
  const where = { key_route: { key, route: input.route } };
  const own = { key, route: input.route };

  const reused = () =>
    new ApiError(
      "IDEMPOTENCY_KEY_REUSED",
      "This request key was already used for a different request.",
    );

  /** The answer this key already holds, or the refusal that says why it is not this caller's. */
  function replay(row: {
    userId: string | null;
    requestHash: string;
    status: number;
    body: Prisma.JsonValue;
  }): CommandResult {
    if (row.userId !== userId) throw reused();
    if (row.requestHash !== requestHash) throw reused();
    return { status: row.status, body: row.body };
  }

  const settle = async (tx: Prisma.TransactionClient, result: CommandResult): Promise<void> => {
    await tx.idempotencyKey.update({
      where,
      data: { status: result.status, body: result.body as never },
    });
  };

  /** Takes the key, or reports that somebody else holds it. */
  const claim = async (): Promise<boolean> => {
    try {
      await prisma.idempotencyKey.create({
        data: {
          key,
          route: input.route,
          userId,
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

  const release = async (): Promise<void> => {
    await prisma.idempotencyKey
      .deleteMany({ where: { ...own, status: IN_PROGRESS } })
      .catch(() => undefined);
  };

  for (let attempt = 0; attempt < REPLAY_ATTEMPTS; attempt += 1) {
    if (await claim()) {
      let result: CommandResult;
      try {
        result = await run({ settle });
      } catch (error) {
        const existing = await prisma.idempotencyKey.findUnique({ where });
        // The command committed and settled, then something after it failed. The answer exists,
        // so this is a replay and not a second run.
        if (existing && existing.status !== IN_PROGRESS) return replay(existing);
        // Nothing was committed, because a writing command settles in the same transaction that
        // writes. The key is free again and the caller sees the failure.
        await release();
        throw error;
      }
      // A command that writes nothing has not settled; settle it here.
      const existing = await prisma.idempotencyKey.findUnique({ where });
      if (existing && existing.status === IN_PROGRESS) await settle(prisma, result);
      return result;
    }

    const existing = await prisma.idempotencyKey.findUnique({ where });
    // The other caller refused and released the key: take it and run.
    if (!existing) continue;
    if (existing.status !== IN_PROGRESS) return replay(existing);
    if (existing.userId !== userId || existing.requestHash !== requestHash) throw reused();
    if (Date.now() - existing.createdAt.getTime() > STALE_CLAIM_MS) {
      // Whoever held this key is gone. With the answer written inside the command's transaction,
      // a claim still at zero cannot be hiding a committed write.
      await release();
      continue;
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
