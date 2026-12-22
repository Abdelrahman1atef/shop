// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { disconnect, db } from "../src/db";
import { resetLimits } from "../src/http/rate_limit";
import { readEnv } from "../src/env";

/**
 * F1.1: the customer can sign up, sign in, read who they are, and sign out.
 *
 * The tests are the six categories the plan names: success, failure, permission, repeat, conflict
 * and missing data. They run against the real database, because the rules being proven are a
 * unique email, a session row that can be revoked, and a cookie that survives a round trip.
 */
const env = readEnv({ ...process.env, NODE_ENV: "test", DATABASE_URL: process.env.DATABASE_URL });
const prisma = db(env.DATABASE_URL);
let app: FastifyInstance;

const stamp = Date.now();
const fresh = {
  email: `signup-${stamp}@example.com`,
  password: "Clinic#2026x",
  name: "Test Clinic",
  // Derived from the run, so a second run against the same database does not collide on it.
  phone: "+2010" + String(stamp).slice(-8),
};

function cookiesFrom(response: { cookies: { name: string; value: string }[] }) {
  return Object.fromEntries(response.cookies.map((cookie) => [cookie.name, cookie.value]));
}

async function post(url: string, payload: unknown, headers: Record<string, string> = {}) {
  return app.inject({
    method: "POST",
    url,
    payload: JSON.stringify(payload),
    headers: { "content-type": "application/json", ...headers },
  });
}

beforeAll(async () => {
  app = await buildApp(env);
  await app.ready();
});

afterAll(async () => {
  await prisma.session.deleteMany({ where: { user: { email: { startsWith: `signup-${stamp}` } } } });
  await prisma.customerProfile.deleteMany({ where: { user: { email: { startsWith: `signup-${stamp}` } } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: `signup-${stamp}` } } });
  await app.close();
  await disconnect();
});

describe("sign-up", () => {
  it("creates the account, signs them in, and issues both cookies", async () => {
    const response = await post("/api/v1/auth/register", fresh);
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.status).toBe(true);
    expect(body.data.role).toBe("customer");
    expect(body.data.email).toBe(fresh.email);
    const cookies = cookiesFrom(response);
    expect(Object.keys(cookies)).toContain("kc-customer-session");
    expect(Object.keys(cookies)).toContain("kc-customer-csrf");
  });

  it("refuses a second account on the same email", async () => {
    const response = await post("/api/v1/auth/register", fresh);
    expect(response.statusCode).toBe(409);
    expect(response.json().code).toBe("CONFLICT");
  });

  it("names the field when the body is missing something", async () => {
    const response = await post("/api/v1/auth/register", { email: "not-an-email", password: "short" });
    expect(response.statusCode).toBe(422);
    expect(response.json().message).toMatch(/email|password|name|phone/);
  });

  it("accepts a password as short as one character, and signs in with it", async () => {
    const person = {
      ...fresh,
      email: `one-letter-${stamp}@example.com`,
      phone: "+2011" + String(stamp).slice(-8),
      password: "a",
    };
    const created = await post("/api/v1/auth/register", person);
    expect(created.statusCode).toBe(200);
    const signedIn = await post("/api/v1/auth/login", {
      email: person.email,
      password: "a",
      app: "customer",
    });
    expect(signedIn.statusCode).toBe(200);
  });

  it("refuses an empty password, the one rule left", async () => {
    const response = await post("/api/v1/auth/register", {
      ...fresh,
      email: `empty-password-${stamp}@example.com`,
      phone: "+2012" + String(stamp).slice(-8),
      password: "",
    });
    expect(response.statusCode).toBe(422);
    expect(response.json().message).toMatch(/password/i);
  });

  it("refuses a body that names the same key twice", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: `{"email":"a@b.com","email":"c@d.com","password":"Clinic#2026x","name":"X","phone":"+201012345678"}`,
      headers: { "content-type": "application/json" },
    });
    expect(response.statusCode).toBe(422);
    expect(response.json().message).toMatch(/twice/);
  });

  it("refuses a body that is not JSON", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: "email=a@b.com",
      headers: { "content-type": "text/plain" },
    });
    expect(response.statusCode).toBe(422);
  });
});

describe("sign-in", () => {
  it("signs in with the right password", async () => {
    const response = await post("/api/v1/auth/login", {
      email: fresh.email,
      password: fresh.password,
      app: "customer",
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.email).toBe(fresh.email);
  });

  it("refuses a wrong password with the same message as an unknown email", async () => {
    const wrong = await post("/api/v1/auth/login", {
      email: fresh.email,
      password: "WrongPassword#1",
      app: "customer",
    });
    const unknown = await post("/api/v1/auth/login", {
      email: `nobody-${stamp}@example.com`,
      password: "WrongPassword#1",
      app: "customer",
    });
    expect(wrong.statusCode).toBe(401);
    expect(unknown.statusCode).toBe(401);
    expect(wrong.json().message).toBe(unknown.json().message);
  });

  it("refuses a customer signing in to the supplier app", async () => {
    const response = await post("/api/v1/auth/login", {
      email: fresh.email,
      password: fresh.password,
      app: "supplier",
    });
    expect(response.statusCode).toBe(403);
  });

  it("signs an admin in with an email and a password, with no second step", async () => {
    const response = await post("/api/v1/auth/login", {
      email: "admin@kelancare.example",
      password: "Admin#2026",
      app: "admin",
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.role).toBe("admin");
    expect(body.data.adminRole).toBe("OWNER");
    // The permission model is what makes an admin action traceable, and it is untouched.
    expect(Array.isArray(body.data.permissions)).toBe(true);
    expect(Object.keys(cookiesFrom(response))).toContain("kc-admin-session");
  });

  it("stops guessing after five tries in a minute", async () => {
    resetLimits();
    const attempts = [];
    for (let index = 0; index < 6; index += 1) {
      attempts.push(
        await post("/api/v1/auth/login", {
          email: `limit-${stamp}@example.com`,
          password: "Guess#2026x",
          app: "customer",
        }),
      );
    }
    expect(attempts.at(-1)?.statusCode).toBe(429);
  });
});

describe("how long a session lives", () => {
  const hours = (ms: number) => ms / 3_600_000;

  /** Signs in and returns the life the server gave the session, in hours. */
  async function life(
    email: string,
    password: string,
    app: "customer" | "supplier" | "admin",
    rememberMe?: boolean,
  ) {
    resetLimits();
    const body: Record<string, unknown> = { email, password, app };
    if (rememberMe !== undefined) body.rememberMe = rememberMe;
    const response = await post("/api/v1/auth/login", body);
    expect(response.statusCode).toBe(200);
    return hours(Date.parse(response.json().data.expiresAt) - Date.now());
  }

  it("gives a supplier one shift when the box is left alone", async () => {
    const lived = await life("supplier@kelancare.example", "Supplier#2026", "supplier");
    expect(lived).toBeGreaterThan(7.5);
    expect(lived).toBeLessThan(8.5);
  });

  it("lifts a supplier session to a month when the box is ticked", async () => {
    const lived = await life("supplier@kelancare.example", "Supplier#2026", "supplier", true);
    expect(lived).toBeGreaterThan(29.5 * 24);
    expect(lived).toBeLessThan(30.5 * 24);
  });

  it("leaves a customer session at a month whether or not the box is ticked", async () => {
    for (const rememberMe of [false, true]) {
      const lived = await life(fresh.email, fresh.password, "customer", rememberMe);
      expect(lived).toBeGreaterThan(29.5 * 24);
      expect(lived).toBeLessThan(30.5 * 24);
    }
  });

  it("lifts an admin session to a month when the box is ticked", async () => {
    const lived = await life("admin@kelancare.example", "Admin#2026", "admin", true);
    expect(lived).toBeGreaterThan(29.5 * 24);
  });

  it("refuses a lifetime the client tries to choose", async () => {
    resetLimits();
    const response = await post("/api/v1/auth/login", {
      email: fresh.email,
      password: fresh.password,
      app: "customer",
      rememberMe: "30d",
    });
    expect(response.statusCode).toBe(422);
  });
});

describe("the session", () => {
  it("reads back who is signed in", async () => {
    resetLimits();
    const login = await post("/api/v1/auth/login", {
      email: fresh.email,
      password: fresh.password,
      app: "customer",
    });
    const cookies = cookiesFrom(login);
    const me = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      cookies,
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().data.email).toBe(fresh.email);
  });

  it("is gone after sign-out, and the old cookie is refused", async () => {
    resetLimits();
    const login = await post("/api/v1/auth/login", {
      email: fresh.email,
      password: fresh.password,
      app: "customer",
    });
    const cookies = cookiesFrom(login);
    const out = await app.inject({ method: "POST", url: "/api/v1/auth/logout", cookies });
    expect(out.statusCode).toBe(200);
    const after = await app.inject({ method: "GET", url: "/api/v1/auth/me", cookies });
    expect(after.statusCode).toBe(401);
  });

  it("refuses a request with no session at all", async () => {
    const response = await app.inject({ method: "GET", url: "/api/v1/auth/me" });
    expect(response.statusCode).toBe(401);
    expect(response.json().code).toBe("UNAUTHENTICATED");
  });
});
