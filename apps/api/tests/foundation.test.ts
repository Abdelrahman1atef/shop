// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { assertCsrf, createSession, readSession, revokeSession } from "../src/auth/session";
import { assertIfMatch, etagFor, runIdempotent, type IdempotentSettlement } from "../src/http/guards";
import { hashPassword, needsRehash, verifyPassword } from "../src/auth/password";

/**
 * The foundation's own tests: the envelope's neighbours (idempotency, ETag, sessions, CSRF,
 * passwords). They run against the real database the CI job provides, because the behaviours
 * that matter here are a unique index and a row that survives a second request.
 */
const url = process.env.DATABASE_URL;
const prisma = new PrismaClient({ datasourceUrl: url });

const testEmail = `foundation-${Date.now()}@example.com`;
let userId = "";

beforeAll(async () => {
  const user = await prisma.user.create({
    data: {
      email: testEmail,
      role: "CUSTOMER",
      status: "ACTIVE",
      passwordHash: await hashPassword("Correct#2026"),
    },
  });
  userId = user.id;
});

beforeEach(async () => {
  await prisma.idempotencyKey.deleteMany({ where: { key: { startsWith: "test-key" } } });
});

afterAll(async () => {
  await prisma.session.deleteMany({ where: { userId } });
  await prisma.idempotencyKey.deleteMany({ where: { userId } });
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

describe.skipIf(!url)("idempotent commands", () => {
  const command = (writes: { count: number }) => async () => {
    writes.count += 1;
    return { status: 200, body: { status: true, message: "", data: { count: writes.count } } };
  };

  it("runs once and replays the stored answer for the same key and body", async () => {
    const writes = { count: 0 };
    const first = await runIdempotent(
      prisma,
      { key: "test-key-1", route: "POST /orders", userId, body: { a: 1 } },
      command(writes),
    );
    const second = await runIdempotent(
      prisma,
      { key: "test-key-1", route: "POST /orders", userId, body: { a: 1 } },
      command(writes),
    );
    expect(writes.count).toBe(1);
    expect(second).toEqual(first);
  });

  it("refuses the same key with a different body", async () => {
    const writes = { count: 0 };
    await runIdempotent(
      prisma,
      { key: "test-key-2", route: "POST /orders", userId, body: { a: 1 } },
      command(writes),
    );
    await expect(
      runIdempotent(
        prisma,
        { key: "test-key-2", route: "POST /orders", userId, body: { a: 2 } },
        command(writes),
      ),
    ).rejects.toThrow(/already used for a different request/);
    expect(writes.count).toBe(1);
  });

  it("runs once when both sends arrive together, which is the double submit it exists for", async () => {
    const writes = { count: 0 };
    const command = async () => {
      writes.count += 1;
      // Long enough for the second request to reach the key while the first still holds it.
      await new Promise((resolve) => setTimeout(resolve, 60));
      return { status: 201, body: { status: true, message: "", data: { count: writes.count } } };
    };
    const [first, second] = await Promise.all([
      runIdempotent(
        prisma,
        { key: "test-key-race", route: "POST /orders", userId, body: { a: 1 } },
        command,
      ),
      runIdempotent(
        prisma,
        { key: "test-key-race", route: "POST /orders", userId, body: { a: 1 } },
        command,
      ),
    ]);
    expect(writes.count).toBe(1);
    expect(second).toEqual(first);
  });

  it("replays a command that committed and then failed, instead of running it twice", async () => {
    const writes = { count: 0 };
    let lost = false;
    const run = async ({ settle }: IdempotentSettlement) => {
      writes.count += 1;
      const result = {
        status: 201,
        body: { status: true, message: "", data: { count: writes.count } },
      };
      // The answer is settled inside the transaction that wrote, and only then does the caller
      // lose its response. That is the window a double submit lives in.
      await prisma.$transaction(async (tx) => settle(tx, result));
      if (!lost) {
        lost = true;
        throw new Error("the answer was lost after the commit");
      }
      return result;
    };
    const input = { key: "test-key-committed", route: "POST /orders", userId, body: { a: 1 } };
    // The command threw after committing, and the caller is answered with the committed answer
    // rather than a failure: the write happened, so the answer to it exists.
    const answered = await runIdempotent(prisma, input, run);
    expect(answered.status).toBe(201);
    expect(answered.body).toEqual({
      status: true,
      message: "",
      data: { count: 1 },
    });
    // And the retry the browser would send replays it, without running the command again.
    const replayed = await runIdempotent(prisma, input, run);
    expect(replayed).toEqual(answered);
    expect(writes.count).toBe(1);
  });

  it("refuses a key another caller already used, instead of answering with their answer", async () => {
    const run = async () => ({ status: 201, body: { status: true, message: "", data: { mine: true } } });
    await runIdempotent(
      prisma,
      { key: "test-key-shared", route: "POST /orders", userId, body: { a: 1 } },
      run,
    );
    await expect(
      runIdempotent(
        prisma,
        { key: "test-key-shared", route: "POST /orders", userId: "someone-else", body: { a: 1 } },
        run,
      ),
    ).rejects.toThrow(/already used for a different request/);
  });

  it("releases the key when the command refuses, so a corrected retry can run", async () => {
    let attempts = 0;
    const command = async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("refused");
      return { status: 201, body: { status: true, message: "", data: { ok: true } } };
    };
    await expect(
      runIdempotent(
        prisma,
        { key: "test-key-refused", route: "POST /orders", userId, body: { a: 1 } },
        command,
      ),
    ).rejects.toThrow(/refused/);
    const retried = await runIdempotent(
      prisma,
      { key: "test-key-refused", route: "POST /orders", userId, body: { a: 1 } },
      command,
    );
    expect(attempts).toBe(2);
    expect(retried.status).toBe(201);
  });

  it("runs twice when no key is sent, which is what a second click means", async () => {
    const writes = { count: 0 };
    await runIdempotent(prisma, { key: undefined, route: "POST /cart/lines", body: {} }, command(writes));
    await runIdempotent(prisma, { key: undefined, route: "POST /cart/lines", body: {} }, command(writes));
    expect(writes.count).toBe(2);
  });
});

describe("etag and if-match", () => {
  it("accepts the version the row is on", () => {
    expect(() => assertIfMatch(etagFor("product", 3), "product", 3)).not.toThrow();
  });

  it("refuses a stale version", () => {
    expect(() => assertIfMatch(etagFor("product", 2), "product", 3)).toThrow(/changed/);
  });

  it("refuses a write with no If-Match at all", () => {
    expect(() => assertIfMatch(undefined, "product", 3)).toThrow(/If-Match/);
  });
});

describe("csrf", () => {
  it("accepts a matching cookie and header", () => {
    expect(() => assertCsrf("abc", "abc")).not.toThrow();
  });

  it("refuses a missing header", () => {
    expect(() => assertCsrf("abc", undefined)).toThrow(/security token/);
  });

  it("refuses a mismatched token", () => {
    expect(() => assertCsrf("abc", "abd")).toThrow(/not valid/);
  });
});

describe.skipIf(!url)("sessions", () => {
  it("issues a session that reads back for the right app", async () => {
    const issued = await createSession(prisma, { userId, app: "customer" });
    const live = await readSession(prisma, issued.handle);
    expect(live?.userId).toBe(userId);
    expect(live?.app).toBe("customer");
    await revokeSession(prisma, issued.sessionId);
  });

  it("does not read a revoked session", async () => {
    const issued = await createSession(prisma, { userId, app: "customer" });
    await revokeSession(prisma, issued.sessionId);
    expect(await readSession(prisma, issued.handle)).toBeNull();
  });

  it("does not read an expired session", async () => {
    const issued = await createSession(prisma, { userId, app: "customer" });
    await prisma.session.update({
      where: { id: issued.sessionId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(await readSession(prisma, issued.handle)).toBeNull();
  });

  it("does not read an unknown handle", async () => {
    expect(await readSession(prisma, "not-a-real-handle")).toBeNull();
  });
});

describe("passwords", () => {
  it("verifies the right password and refuses the wrong one", async () => {
    const stored = await hashPassword("Correct#2026");
    expect(await verifyPassword("Correct#2026", stored)).toBe(true);
    expect(await verifyPassword("wrong", stored)).toBe(false);
  });

  it("does not report a current hash as needing a rehash", async () => {
    expect(needsRehash(await hashPassword("Correct#2026"))).toBe(false);
  });

  it("refuses a stored value that is not a hash", async () => {
    expect(await verifyPassword("anything", "plain-text")).toBe(false);
  });
});
