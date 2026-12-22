// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { disconnect, db } from "../src/db";
import { resetLimits } from "../src/http/rate_limit";
import { readEnv } from "../src/env";

/**
 * F1.2: an admin invites a supplier's person, that person accepts and sets a password, and the
 * supplier app then knows which supplier they belong to.
 *
 * The six categories the plan names, in order: success, failure, permission, repeat, conflict
 * and missing data. They run against the real database, because the rules being proven are a
 * token that is spent once, an expiry that is honoured, and a membership row that scopes every
 * later read.
 */
const env = readEnv({ ...process.env, NODE_ENV: "test", DATABASE_URL: process.env.DATABASE_URL });
const prisma = db(env.DATABASE_URL);
let app: FastifyInstance;

const stamp = Date.now();
const KELANCARE = "kelancare-supply";
const NILE = "nile-supply";
const invitee = (suffix: string) => `invitee-${suffix}-${stamp}@example.com`;

async function post(url: string, payload: unknown, headers: Record<string, string> = {}) {
  return app.inject({
    method: "POST",
    url,
    payload: JSON.stringify(payload),
    headers: { "content-type": "application/json", ...headers },
  });
}

function cookieHeader(response: { cookies: { name: string; value: string }[] }) {
  return response.cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
}

let adminCookie = "";

async function invite(supplierId: string, email: string, memberRole = "STAFF") {
  return post(
    `/api/v1/admin/suppliers/${supplierId}/invite`,
    { email, memberRole },
    { cookie: adminCookie },
  );
}

beforeAll(async () => {
  app = await buildApp(env);
  await app.ready();
  resetLimits();
  const signIn = await post("/api/v1/auth/login", {
    email: "admin@kelancare.example",
    password: "Admin#2026",
    app: "admin",
  });
  expect(signIn.statusCode).toBe(200);
  adminCookie = cookieHeader(signIn);
});

afterAll(async () => {
  const people = { email: { contains: `-${stamp}@example.com` } };
  await prisma.session.deleteMany({ where: { user: people } });
  await prisma.supplierMember.deleteMany({ where: { user: people } });
  await prisma.user.deleteMany({ where: people });
  await prisma.invite.deleteMany({ where: { email: { contains: `-${stamp}@example.com` } } });
  await app.close();
  await disconnect();
});

describe("supplier invitation", () => {
  it("invites, accepts, and signs in scoped to that supplier", async () => {
    const email = invitee("happy");
    const sent = await invite(KELANCARE, email);
    expect(sent.statusCode).toBe(201);
    const token = sent.json().data.token as string;
    expect(sent.json().data.supplierId).toBe(KELANCARE);

    const accepted = await post("/api/v1/auth/invite/accept", {
      token,
      name: "Invited Person",
      password: "one",
    });
    expect(accepted.statusCode).toBe(200);
    expect(accepted.json().data.supplierId).toBe(KELANCARE);
    expect(Object.keys(Object.fromEntries(accepted.cookies.map((c) => [c.name, c.value])))).toContain(
      "kc-supplier-session",
    );

    const signedIn = await post("/api/v1/auth/login", { email, password: "one", app: "supplier" });
    expect(signedIn.statusCode).toBe(200);
    expect(signedIn.json().data.supplierId).toBe(KELANCARE);
    expect(signedIn.json().data.role).toBe("supplier");
  });

  it("refuses the same token a second time, and does not create a second person", async () => {
    const email = invitee("twice");
    const token = (await invite(NILE, email)).json().data.token as string;
    const first = await post("/api/v1/auth/invite/accept", {
      token,
      name: "Invited Person",
      password: "one",
    });
    expect(first.statusCode).toBe(200);

    const second = await post("/api/v1/auth/invite/accept", {
      token,
      name: "Invited Person",
      password: "one",
    });
    expect(second.statusCode).toBe(410);
    expect(second.json().message).toMatch(/already been used/i);
    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });

  it("refuses an expired invitation with its own message", async () => {
    const email = invitee("expired");
    const sent = await invite(KELANCARE, email);
    const token = sent.json().data.token as string;
    // Time passes: the row is the same one, with its expiry in the past.
    await prisma.invite.update({
      where: { id: sent.json().data.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const response = await post("/api/v1/auth/invite/accept", {
      token,
      name: "Invited Person",
      password: "one",
    });
    expect(response.statusCode).toBe(410);
    expect(response.json().message).toMatch(/expired/i);
  });

  it("supersedes the earlier link when the same person is invited again", async () => {
    const email = invitee("again");
    const first = (await invite(KELANCARE, email)).json().data.token as string;
    const second = (await invite(KELANCARE, email)).json().data.token as string;
    expect(second).not.toBe(first);

    const withOld = await post("/api/v1/auth/invite/accept", {
      token: first,
      name: "Invited Person",
      password: "one",
    });
    expect(withOld.statusCode).toBe(410);

    const withNew = await post("/api/v1/auth/invite/accept", {
      token: second,
      name: "Invited Person",
      password: "one",
    });
    expect(withNew.statusCode).toBe(200);
  });
});

describe("supplier invitation permissions", () => {
  it("refuses an invitation with no admin session", async () => {
    const response = await post(`/api/v1/admin/suppliers/${KELANCARE}/invite`, {
      email: invitee("anon"),
      memberRole: "STAFF",
    });
    expect(response.statusCode).toBe(401);
  });

  it("refuses a supplier session on the admin route", async () => {
    const email = invitee("supplier-session");
    const token = (await invite(KELANCARE, email)).json().data.token as string;
    const accepted = await post("/api/v1/auth/invite/accept", {
      token,
      name: "Invited Person",
      password: "one",
    });
    const supplierCookie = cookieHeader(accepted);
    const response = await post(
      `/api/v1/admin/suppliers/${NILE}/invite`,
      { email: invitee("sneaky"), memberRole: "STAFF" },
      { cookie: supplierCookie },
    );
    expect(response.statusCode).toBe(403);
  });

  it("refuses a customer account on the supplier app", async () => {
    const response = await post("/api/v1/auth/login", {
      email: "clinic@example.com",
      password: "Customer#2026",
      app: "supplier",
    });
    expect(response.statusCode).toBe(403);
  });
});

describe("supplier invitation conflicts and gaps", () => {
  it("refuses an invitation for an email that already has an account", async () => {
    const response = await invite(KELANCARE, "clinic@example.com");
    expect(response.statusCode).toBe(409);
  });

  it("refuses an invitation for a supplier that does not exist", async () => {
    const response = await invite("no-such-supplier", invitee("ghost"));
    expect(response.statusCode).toBe(404);
  });

  it("refuses an unknown token, a missing name and an empty password", async () => {
    const unknown = await post("/api/v1/auth/invite/accept", {
      token: "x".repeat(32),
      name: "Invited Person",
      password: "one",
    });
    expect(unknown.statusCode).toBe(404);

    const token = (await invite(KELANCARE, invitee("gaps"))).json().data.token as string;
    const noName = await post("/api/v1/auth/invite/accept", { token, password: "one" });
    expect(noName.statusCode).toBe(422);

    const empty = await post("/api/v1/auth/invite/accept", { token, name: "Invited Person", password: "" });
    expect(empty.statusCode).toBe(422);
  });
});
